-- F3-02 (#45) · El email de un cliente es opcional, pero único entre los clientes de cada
-- entrenador, sin distinguir mayúsculas ("Ana@x.com" y "ana@x.com" son el mismo).
-- Dos entrenadores sí pueden tener un cliente con el mismo email (alguien que cambia de gimnasio).
-- La app guarda el email ya en minúsculas, pero el índice no depende de ello.

create unique index clients_trainer_id_email_key
  on public.clients (trainer_id, lower(email))
  where email is not null;
