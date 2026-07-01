<?php
declare(strict_types=1);

class LicenseIssuer
{
    private string $privateKeyPath;

    public function __construct(string $privateKeyPath)
    {
        if (!file_exists($privateKeyPath)) {
            throw new RuntimeException("Chave privada não encontrada: $privateKeyPath");
        }
        $this->privateKeyPath = $privateKeyPath;
    }

    /**
     * Emite um bundle de licença assinado com Ed25519.
     * @param array<string, mixed> $documento
     * @return array{documento: array<string, mixed>, assinatura_b64: string}
     */
    public function issue(array $documento): array
    {
        $json = json_encode($documento, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        $privateKey = openssl_pkey_get_private('file://' . $this->privateKeyPath);
        if ($privateKey === false) {
            throw new RuntimeException('Falha ao carregar chave privada Ed25519');
        }

        $signature = '';
        if (!openssl_sign($json, $signature, $privateKey, OPENSSL_ALGO_SHA512)) {
            throw new RuntimeException('Falha ao assinar documento de licença');
        }

        return [
            'documento'      => $documento,
            'assinatura_b64' => rtrim(strtr(base64_encode($signature), '+/', '-_'), '='),
        ];
    }
}
