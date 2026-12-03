# Review: kitchen/T01

## End review

### Adversary — pass
- Medium · code · Wake lock released by the system (battery saver, OS) while the page is visible: `release` listener only clears the sentinel, state stays Held, no new request, no message. Breaks AC-5. Fix: when the release is not ours and the page is visible, ask again; failure → Unavailable.
- Low · human · Lock held while an error/missing screen shows (`select()` holds before the recipe loads). Recommend holding only once loaded.
- Low · human · Recipe edited/deleted elsewhere mid-cook: kitchen keeps its loaded copy. Recommend leave as is for v1.

### UI reviewer — fail
- High · code · blocks merge · On a long step, Quitter and Ingrédients sit in the header that scrolls with the text (y=−2296 at the bottom of a 2000-char step at 360). Breaks AC-8 « toujours visible », weakens AC-4. Fix: pin the top bar, or scroll only the step text between two fixed bars. Evidence: qa/360x740-etape-longue-bas.png.
- Low · code · Wake-lock message not « discret » (AC-5): ~70px tinted box on every screen pushes the step text to y≈310. One-line muted note, or show once.
- Low · code · Recipe card: Cuisiner same size as Supprimer/Modifier at 1280; at 360 red Supprimer 12px above Cuisiner in the thumb zone. Vision § 5 « une action principale par écran ».
- Low · code · Lone Suivant 720px wide on the ingredients screen at 1280 (stretched control).

### Light tester — fail
- High · code · blocks merge · At 320×568, a long step pushes Précédent/Suivant to the end of the page (y≈3546): the two buttons wrap onto two rows, the action bar becomes too tall to stick and falls back to `.in-flow`. Breaks AC-7.
- Low · code · Load error on /cook/:id offers only Quitter (→ card, which fails too) and Réessayer; no way back to the list, unlike the card. AC-8 says « retour à mes recettes ».
- Suggestion · double tap on Suivant skips a step (wet fingers) — short debounce?
- Suggestion · `.step-text` line-height 1.25; 1.4–1.6 reads better for long text.

### Flow test — pass
- Medium · code · Document title falls back to « Mode cuisine » after any step/servings change (query-param navigation re-runs TitleDocument with the route title; the container effect doesn't re-run). Breaks AC-9.
