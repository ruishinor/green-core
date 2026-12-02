-- Match the case-insensitive invitation lookup and acceptance contract.
-- Fail closed if historical rows collide; no implicit deletion or role selection.
create unique index invitations_workspace_email_ci on invitations (workspace_id, lower(email));
