-- Schema MySQL para o servidor de licenças (kilsystemangola.com)
-- Executar uma vez na instalação

CREATE DATABASE IF NOT EXISTS kilsystem_licenses CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE kilsystem_licenses;

CREATE TABLE IF NOT EXISTS clientes (
    id            CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    nome          VARCHAR(200) NOT NULL,
    email         VARCHAR(150) NOT NULL UNIQUE,
    telefone      VARCHAR(30),
    nif           VARCHAR(20),
    criado_em     DATETIME DEFAULT NOW(),
    ativo         TINYINT(1) DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS estabelecimentos (
    id            CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    cliente_id    CHAR(36) NOT NULL,
    nome          VARCHAR(200) NOT NULL,
    tipo          ENUM('hotel','restaurante','hotel_restaurante') DEFAULT 'hotel_restaurante',
    cidade        VARCHAR(100),
    FOREIGN KEY (cliente_id) REFERENCES clientes(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS licencas (
    id               CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    cliente_id       CHAR(36) NOT NULL,
    chave            VARCHAR(64) NOT NULL UNIQUE,
    plano            ENUM('demo','1ano','2anos','3anos') NOT NULL,
    expira_em        DATETIME NOT NULL,
    max_utilizadores SMALLINT DEFAULT 10,
    modulos          JSON NOT NULL DEFAULT ('["hotel","restaurante","financeiro"]'),
    machine_id       VARCHAR(64),
    activada_em      DATETIME,
    ativa            TINYINT(1) DEFAULT 1,
    criado_em        DATETIME DEFAULT NOW(),
    FOREIGN KEY (cliente_id) REFERENCES clientes(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS activacoes (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    licenca_id  CHAR(36) NOT NULL,
    machine_id  VARCHAR(64) NOT NULL,
    ip          VARCHAR(45),
    activada_em DATETIME DEFAULT NOW(),
    FOREIGN KEY (licenca_id) REFERENCES licencas(id)
) ENGINE=InnoDB;

-- Índices
CREATE INDEX idx_licencas_chave      ON licencas(chave);
CREATE INDEX idx_licencas_cliente    ON licencas(cliente_id);
CREATE INDEX idx_activacoes_licenca  ON activacoes(licenca_id);
