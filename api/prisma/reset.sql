TRUNCATE callback_events, callbacks, agents RESTART IDENTITY;

INSERT INTO agents (id, name, language, is_active, max_open) VALUES
  (1, 'Asha',   'hindi',   true,  2),
  (2, 'Vikram', 'hindi',   true,  2),
  (3, 'Meena',  'hindi',   false, 5),
  (4, 'Divya',  'kannada', true,  1),
  (5, 'Arjun',  'tamil',   true,  3);
