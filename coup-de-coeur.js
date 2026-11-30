/* Coup de cœur Venivi : le bandeau mis en avant en haut de l'accueil.
   Pour l'allumer : passer actif à true, remplir les champs, puis déposer ce fichier sur GitHub et lancer Run workflow.
   - titre : le nom du spectacle tel qu'il apparaît dans Venivi (la fiche s'ouvre alors directement)
   - salle, texte : ce qui s'affiche sur le bandeau (texte : une ou deux phrases)
   - lien : page externe utilisée seulement si le spectacle n'est pas trouvé dans Venivi (sinon laisser "")
   - jusquau : dernier jour d'affichage, au format AAAA-MM-JJ */
window.VENIVI_COUP_DE_COEUR = {
  actif: false,
  titre: "Restons calmes !",
  salle: "La Grande Comédie, Paris 9e",
  texte: "Notre coup de cœur de la semaine : une comédie qui fait du bien, à voir à deux ou entre amis.",
  lien: "",
  jusquau: "2026-12-31"
};
