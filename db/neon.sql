-- Rode UMA vez no SQL Editor do Neon, ANTES da primeira migração.
-- Troque a senha abaixo por uma longa e aleatória (letras, números e símbolos como - _).
CREATE ROLE chiaro_app LOGIN PASSWORD 'TROQUE_ESTA_SENHA';

GRANT USAGE ON SCHEMA public TO chiaro_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO chiaro_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE ON SEQUENCES TO chiaro_app;
