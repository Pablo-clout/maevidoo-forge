import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { bouton, champ, chargementVisible, dialogue, lien, messages } from './testing';
import { UiBouton } from './bouton';
import { UiChampTexte } from './champ-texte';
import { UiChargement } from './chargement';
import { UiDialogueConfirmation } from './dialogue-confirmation';
import { UiLien } from './lien';
import { UiMessage } from './message';

@Component({
  imports: [UiBouton, UiChampTexte, UiChargement, UiDialogueConfirmation, UiLien, UiMessage],
  template: `
    <ui-champ-texte libelle="Titre" [(valeur)]="titre" [erreur]="erreur()" />
    <ui-champ-texte libelle="Quantité" modeSaisie="decimal" />
    <ui-champ-texte libelle="Étape" [multiligne]="true" />
    <ui-bouton variante="principal" [occupe]="occupe()" (appui)="appuis = appuis + 1">Enregistrer</ui-bouton>
    <ui-bouton nomAccessible="Retirer l'ingrédient 3" (appui)="ouvert.set(true)">Retirer</ui-bouton>
    <ui-lien vers="/recettes" variante="retour">Mes recettes</ui-lien>
    <ui-message variante="erreur" annonce="alerte">Échec</ui-message>
    @if (charge()) {
      <ui-chargement libelle="Chargement" />
    }
    <ui-dialogue-confirmation
      [ouvert]="ouvert()"
      titre="Supprimer ?"
      texte="Définitivement."
      libelleAnnuler="Annuler"
      libelleConfirmer="Supprimer"
      (annuler)="annulations = annulations + 1; ouvert.set(false)"
    />
  `,
})
class Hote {
  readonly titre = signal('');
  readonly erreur = signal<string | null>(null);
  readonly occupe = signal(false);
  readonly ouvert = signal(false);
  readonly charge = signal(false);
  appuis = 0;
  annulations = 0;
}

describe('ui-wrapper', () => {
  async function monter() {
    TestBed.configureTestingModule({ imports: [Hote], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Hote);
    document.body.appendChild(fixture.nativeElement);
    await fixture.whenStable();
    return { fixture, hote: fixture.componentInstance, racine: fixture.nativeElement as HTMLElement };
  }

  afterEach(() => vi.useRealTimers());

  it('champ: two-way value, error tied to the control, keyboards', async () => {
    const { fixture, hote, racine } = await monter();
    champ(racine, 'Titre').saisir('Tarte');
    expect(hote.titre()).toBe('Tarte');
    expect(champ(racine, 'Titre').estInvalide()).toBe(false);
    hote.erreur.set('Le titre est obligatoire.');
    await fixture.whenStable();
    const titre = champ(racine, 'Titre');
    expect(titre.erreur()).toContain('Le titre est obligatoire.');
    expect(titre.estInvalide()).toBe(true);
    expect(titre.erreurLiee()).toBe(true);
    expect(champ(racine, 'Quantité').modeSaisie()).toBe('decimal');
    expect(champ(racine, 'Étape').estMultiligne()).toBe(true);
  });

  it('bouton: ignores presses while busy, keeps its accessible name', async () => {
    const { fixture, hote, racine } = await monter();
    bouton(racine, 'Enregistrer').appuyer();
    expect(hote.appuis).toBe(1);
    hote.occupe.set(true);
    await fixture.whenStable();
    expect(bouton(racine, 'Enregistrer').estOccupe()).toBe(true);
    bouton(racine, 'Enregistrer').appuyer();
    expect(hote.appuis).toBe(1);
    expect(bouton(racine, "Retirer l'ingrédient 3").texte()).toBe('Retirer');
  });

  it('dialogue: opens with focus on cancel, Escape cancels, focus returns to the opener', async () => {
    const { fixture, hote, racine } = await monter();
    const ouvreur = bouton(racine, "Retirer l'ingrédient 3");
    ouvreur.element.focus();
    ouvreur.appuyer();
    await fixture.whenStable();
    const d = dialogue(racine);
    expect(d.estOuvert()).toBe(true);
    expect(d.titre()).toBe('Supprimer ?');
    expect(d.bouton('Annuler').aLeFocus()).toBe(true);
    d.echap();
    await fixture.whenStable();
    expect(hote.annulations).toBe(1);
    expect(d.estOuvert()).toBe(false);
    expect(ouvreur.aLeFocus()).toBe(true);
  });

  it('lien and message', async () => {
    const { racine } = await monter();
    expect(lien(racine, 'Mes recettes').href()).toBe('/recettes');
    expect(messages(racine)[0].role()).toBe('alert');
    expect(messages(racine)[0].texte()).toBe('Échec');
  });

  it('chargement: shown only after 300 ms', async () => {
    const { fixture, hote, racine } = await monter();
    vi.useFakeTimers();
    hote.charge.set(true);
    fixture.detectChanges();
    vi.advanceTimersByTime(299);
    fixture.detectChanges();
    expect(chargementVisible(racine)).toBe(false);
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(chargementVisible(racine)).toBe(true);
  });
});
