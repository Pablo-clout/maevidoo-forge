2026-12-06 · import-photo/T03 · Lecture de la photo par Ollama sur le PC de Pablo d'abord ; si elle échoue, l'écran propose de relire la même photo avec Claude
  - Ollama par défaut, Claude seulement sur « oui » de Pablo (?reader=claude) — rien ne part chez Anthropic sans son accord (Pablo, 6 déc. 18:33)
  - Lecture coupée quand le client raccroche (DeferredResult + ReadingRunner) — Ollama ne lit qu'une image à la fois, une lecture abandonnée bloquait la suivante
  - Ollama : connexion 5 s, lecture 120 s, think false, keep_alive 30m, num_ctx 8192 ; front 150 s (Ollama) / 120 s (Claude)
