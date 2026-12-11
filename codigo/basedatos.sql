-- RPG Manager: estructura de la base de datos y datos de prueba.
-- Importar en phpMyAdmin (pestaña Importar) o con: mysql -u root < codigo/basedatos.sql
-- Borra y vuelve a crear la base de datos: se puede importar tantas veces como haga falta.

SET NAMES utf8mb4;

DROP DATABASE IF EXISTS rpg_manager;
CREATE DATABASE rpg_manager CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE rpg_manager;

-- =====================================================================
-- 1. ESTRUCTURA
-- Borrado: lo que pertenece a una campaña o a un personaje se borra con
-- él (CASCADE). Un usuario con campañas o personajes no se puede borrar
-- (RESTRICT). Las notificaciones se conservan aunque se borre el
-- remitente o la campaña (SET NULL).
-- =====================================================================

CREATE TABLE users (
  id_user       INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('dm','player') NOT NULL
);

CREATE TABLE campaigns (
  id_campaign     INT AUTO_INCREMENT PRIMARY KEY,
  dm_id           INT NOT NULL,
  title           VARCHAR(150) NOT NULL,
  theme           VARCHAR(100),
  system          VARCHAR(100),
  setting         VARCHAR(150),
  status          ENUM('recruiting','active','finished') NOT NULL DEFAULT 'recruiting',
  visibility      ENUM('public','private') NOT NULL DEFAULT 'public',
  modality        ENUM('online','in_person','hybrid') NOT NULL DEFAULT 'online',
  level           VARCHAR(50),
  usual_schedule  VARCHAR(150),
  available_slots INT NOT NULL DEFAULT 0,
  FOREIGN KEY (dm_id) REFERENCES users(id_user) ON DELETE RESTRICT
);

CREATE TABLE characters (
  id_character    INT AUTO_INCREMENT PRIMARY KEY,
  user_id         INT NOT NULL,
  name            VARCHAR(100) NOT NULL,
  race            VARCHAR(50) NOT NULL,
  character_class VARCHAR(50) NOT NULL,
  level           INT NOT NULL DEFAULT 1,
  image           VARCHAR(255),
  strength        INT NOT NULL,
  dexterity       INT NOT NULL,
  constitution    INT NOT NULL,
  intelligence    INT NOT NULL,
  wisdom          INT NOT NULL,
  charisma        INT NOT NULL,
  hp_max          INT NOT NULL,
  hp_current      INT NOT NULL,
  resistance      INT NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id_user) ON DELETE RESTRICT
);

CREATE TABLE character_skills (
  id_skill     INT AUTO_INCREMENT PRIMARY KEY,
  character_id INT NOT NULL,
  name         VARCHAR(100) NOT NULL,
  description  TEXT,
  level        INT NOT NULL DEFAULT 1,
  FOREIGN KEY (character_id) REFERENCES characters(id_character) ON DELETE CASCADE
);

CREATE TABLE inventory_items (
  id_item      INT AUTO_INCREMENT PRIMARY KEY,
  character_id INT NOT NULL,
  name         VARCHAR(100) NOT NULL,
  description  TEXT,
  quantity     INT NOT NULL DEFAULT 1,
  weight       DECIMAL(8,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (character_id) REFERENCES characters(id_character) ON DELETE CASCADE
);

CREATE TABLE character_modifiers (
  id_modifier  INT AUTO_INCREMENT PRIMARY KEY,
  character_id INT NOT NULL,
  name         VARCHAR(100) NOT NULL,
  description  TEXT,
  value        INT NOT NULL,
  duration     VARCHAR(100),
  FOREIGN KEY (character_id) REFERENCES characters(id_character) ON DELETE CASCADE
);

CREATE TABLE campaign_players (
  id_participation INT AUTO_INCREMENT PRIMARY KEY,
  campaign_id      INT NOT NULL,
  character_id     INT NOT NULL,
  status           ENUM('active','left','expelled') NOT NULL DEFAULT 'active',
  expulsion_reason TEXT,
  joined_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (campaign_id, character_id),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id_campaign) ON DELETE CASCADE,
  FOREIGN KEY (character_id) REFERENCES characters(id_character) ON DELETE CASCADE
);

CREATE TABLE npcs (
  id_npc      INT AUTO_INCREMENT PRIMARY KEY,
  campaign_id INT NOT NULL,
  name        VARCHAR(100) NOT NULL,
  description TEXT,
  mission     TEXT,
  hp_max      INT NOT NULL,
  hp_current  INT NOT NULL,
  resistance  INT NOT NULL DEFAULT 0,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id_campaign) ON DELETE CASCADE
);

CREATE TABLE game_sessions (
  id_session     INT AUTO_INCREMENT PRIMARY KEY,
  campaign_id    INT NOT NULL,
  title          VARCHAR(150) NOT NULL,
  session_number INT NOT NULL,
  session_date   DATETIME NOT NULL,
  location       VARCHAR(150),
  description    TEXT,
  status         ENUM('planned','completed','cancelled') NOT NULL DEFAULT 'planned',
  UNIQUE (campaign_id, session_number),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id_campaign) ON DELETE CASCADE
);

CREATE TABLE invitations (
  id_invitation INT AUTO_INCREMENT PRIMARY KEY,
  campaign_id   INT NOT NULL,
  user_id       INT NOT NULL,
  status        ENUM('pending','accepted','rejected') NOT NULL DEFAULT 'pending',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  responded_at  DATETIME,
  UNIQUE (campaign_id, user_id),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id_campaign) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id_user) ON DELETE CASCADE
);

CREATE TABLE notes (
  id_note      INT AUTO_INCREMENT PRIMARY KEY,
  campaign_id  INT NOT NULL,
  character_id INT NOT NULL,
  title        VARCHAR(150) NOT NULL,
  content      TEXT NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id_campaign) ON DELETE CASCADE,
  FOREIGN KEY (character_id) REFERENCES characters(id_character) ON DELETE CASCADE
);

CREATE TABLE notifications (
  id_notification INT AUTO_INCREMENT PRIMARY KEY,
  user_id         INT NOT NULL,
  sender_id       INT,
  campaign_id     INT,
  type            ENUM('invitation','accepted','rejected','expulsion','broadcast') NOT NULL,
  title           VARCHAR(150) NOT NULL,
  message         TEXT NOT NULL,
  is_read         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id_user) ON DELETE CASCADE,
  FOREIGN KEY (sender_id) REFERENCES users(id_user) ON DELETE SET NULL,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id_campaign) ON DELETE SET NULL
);

-- =====================================================================
-- 2. DATOS DE PRUEBA
-- Contraseña de los dos usuarios: rpg12345 (guardada con password_hash).
-- Campañas e invitaciones: iguales a los mocks (mismos id y datos).
-- Personajes y participaciones: se añadirán con el mock de personajes.
-- =====================================================================

INSERT INTO users (id_user, name, email, password_hash, role) VALUES
  (1, 'Máster de prueba',  'dm@rpg.test',      '$2y$10$ZOkQX1jW5ys.LYxpoY2dIOb6WdFIePh0sRznBHHtvcfKNQs79UgO.', 'dm'),
  (2, 'Jugador de prueba', 'jugador@rpg.test', '$2y$10$Yt3Ne3sI9e58qyqhTNWbXOwCR42BpM6RGp7Pw7UOzj3XfN787PLui', 'player');

INSERT INTO campaigns (id_campaign, dm_id, title, theme, system, setting, status, visibility, modality, level, usual_schedule, available_slots) VALUES
  (1, 1, 'La sombra del dragón',   'Fantasía',          'D&D 5e',     'Reino de Eldoria',    'recruiting', 'public',  'online',    'Nivel 1-5',  'Viernes 18:00',  3),
  (2, 1, 'Misterios de Ravenwood', 'Terror y misterio', 'D&D 5e',     'Pueblo de Ravenwood', 'active',     'private', 'hybrid',    'Nivel 5-10', 'Sábados 17:00',  0),
  (3, 1, 'Los reinos olvidados',   'Aventura',          'Pathfinder', 'Tierras antiguas',    'recruiting', 'public',  'in_person', 'Nivel 1-10', 'Domingos 16:00', 2);

INSERT INTO invitations (id_invitation, campaign_id, user_id, status, created_at, responded_at) VALUES
  (1, 1, 2, 'pending', '2026-12-11 09:00:00', NULL),
  (2, 3, 2, 'pending', '2026-12-11 09:15:00', NULL);
