# Frimage

Générateur d'images utilisant Hugging Face Inference Providers.

1. Créez un jeton Hugging Face autorisé à appeler les « Inference Providers ».
2. `npm install`
3. Définissez `HF_TOKEN` (PowerShell : `$env:HF_TOKEN="hf_..."`), puis `npm start`.
4. Ouvrez http://localhost:3000 (et non le fichier HTML directement).

`HF_CHAT_MODEL` permet de changer le modèle qui rédige les prompts.
