<?php
declare(strict_types=1);
header('Content-Type: application/json');
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../src/LicenseIssuer.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Método não permitido']);
    exit;
}

$body = json_decode(file_get_contents('php://input'), true);
$machine_id       = trim($body['machine_id'] ?? '');
$license_key      = trim($body['license_key'] ?? '');
$estabelecimento_id = trim($body['estabelecimento_id'] ?? '');

if (!$machine_id || !$license_key || !$estabelecimento_id) {
    http_response_code(400);
    echo json_encode(['error' => 'Campos obrigatórios em falta']);
    exit;
}

// Busca a licença na BD
$stmt = $pdo->prepare('SELECT * FROM licencas WHERE chave = ? AND ativa = 1');
$stmt->execute([$license_key]);
$licenca = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$licenca) {
    http_response_code(404);
    echo json_encode(['error' => 'Chave de licença inválida ou inativa']);
    exit;
}

// Verifica se já está activada para outra máquina
if ($licenca['machine_id'] && $licenca['machine_id'] !== $machine_id) {
    http_response_code(409);
    echo json_encode(['error' => 'Licença já activada noutro dispositivo']);
    exit;
}

// Busca dados do cliente
$stmt2 = $pdo->prepare('SELECT c.nome, e.nome AS estab_nome FROM clientes c JOIN estabelecimentos e ON e.cliente_id = c.id WHERE e.id = ?');
$stmt2->execute([$estabelecimento_id]);
$cliente = $stmt2->fetch(PDO::FETCH_ASSOC);

if (!$cliente) {
    http_response_code(404);
    echo json_encode(['error' => 'Estabelecimento não encontrado']);
    exit;
}

// Emite o documento de licença assinado
$issuer = new LicenseIssuer(__DIR__ . '/../config/keys/private.key');
$bundle = $issuer->issue([
    'version'            => 1,
    'license_key'        => $license_key,
    'estabelecimento_id' => $estabelecimento_id,
    'machine_id'         => $machine_id,
    'plano'              => $licenca['plano'],
    'emitida_em'         => date('c'),
    'expira_em'          => $licenca['expira_em'],
    'max_utilizadores'   => (int) $licenca['max_utilizadores'],
    'modulos'            => json_decode($licenca['modulos'], true),
    'cliente_nome'       => $cliente['nome'],
]);

// Actualiza machine_id e data de activação
$stmt3 = $pdo->prepare('UPDATE licencas SET machine_id = ?, activada_em = NOW() WHERE chave = ?');
$stmt3->execute([$machine_id, $license_key]);

// Regista activação
$stmt4 = $pdo->prepare('INSERT INTO activacoes (licenca_id, machine_id, ip, activada_em) VALUES (?, ?, ?, NOW())');
$stmt4->execute([$licenca['id'], $machine_id, $_SERVER['REMOTE_ADDR'] ?? '']);

echo json_encode($bundle);
