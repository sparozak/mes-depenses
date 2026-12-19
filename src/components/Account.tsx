import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/sync';
import { useSync } from '../lib/useSync';

type Mode = 'signin' | 'signup' | 'reset' | 'newpass';

/* Connexion par e-mail + mot de passe : elle marche aussi dans l'app installée
   sur iPhone, dont le stockage est séparé de Safari. Les e-mails (confirmation,
   mot de passe oublié) peuvent s'ouvrir n'importe où. */
export function Account() {
  const { status, lastSync, user, run } = useSync();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') { setMode('newpass'); location.hash = '#reglages'; } });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabase)
    return (
      <div className="card"><h2>Compte et synchronisation</h2>
        <p className="note">Mode local : vos dépenses sont enregistrées sur cet appareil et l'app marche sans internet.</p></div>);

  const go = (m: Mode) => { setMode(m); setErr(''); setMsg(''); };
  async function submit(ev: FormEvent) {
    ev.preventDefault();
    setErr(''); setMsg(''); setBusy(true);
    const auth = supabase!.auth, e = email.trim();
    try {
      if (mode === 'signin') {
        const { error } = await auth.signInWithPassword({ email: e, password: pass });
        if (error) setErr(/confirm/i.test(error.message) ? "Adresse pas encore confirmée : ouvrez le lien reçu par e-mail (où vous voulez), puis reconnectez-vous ici."
          : 'E-mail ou mot de passe incorrect.');
      } else if (mode === 'signup') {
        if (pass.length < 8) { setErr('Choisissez un mot de passe d’au moins 8 caractères.'); return; }
        const { data, error } = await auth.signUp({ email: e, password: pass, options: { emailRedirectTo: location.origin } });
        if (error) setErr(/registered|exists/i.test(error.message) ? 'Un compte existe déjà avec cette adresse : connectez-vous.' : "La création du compte a échoué. Réessayez dans une minute.");
        else if (!data.session) { setMsg('Compte créé. Ouvrez le lien de confirmation reçu par e-mail (sur n’importe quel appareil), puis revenez ici pour vous connecter.'); setMode('signin'); }
      } else if (mode === 'reset') {
        const { error } = await auth.resetPasswordForEmail(e, { redirectTo: location.origin });
        if (error) setErr("L'envoi a échoué. Réessayez dans une minute.");
        else setMsg('E-mail envoyé. Ouvrez le lien qu’il contient pour choisir un nouveau mot de passe, puis connectez-vous ici avec celui-ci.');
      } else {
        if (pass.length < 8) { setErr('Au moins 8 caractères.'); return; }
        const { error } = await auth.updateUser({ password: pass });
        if (error) setErr('Le changement a échoué. Redemandez un e-mail.');
        else { setMsg('Mot de passe changé.'); setMode('signin'); }
      }
    } finally { setBusy(false); }
  }

  if (user && mode !== 'newpass')
    return (
      <div className="card"><h2>Compte et synchronisation</h2>
        <p>Connecté en tant que <b>{user.email}</b>.</p>
        <p className="note">{status === 'offline' ? 'Hors connexion : vos saisies sont gardées sur l’appareil et partiront au retour du réseau.'
          : status === 'error' ? 'La dernière synchronisation a échoué. Nouvel essai automatique.'
          : lastSync ? `Synchronisé à ${new Date(lastSync).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.` : 'Synchronisation en cours…'}</p>
        <div className="btns"><button className="btn" onClick={run}>Synchroniser maintenant</button>
          <button className="btn dan" onClick={() => supabase!.auth.signOut()}>Se déconnecter</button></div>
      </div>);

  const titles: Record<Mode, string> = { signin: 'Se connecter', signup: 'Créer un compte', reset: 'Recevoir un lien de réinitialisation', newpass: 'Enregistrer le nouveau mot de passe' };
  return (
    <div className="card"><h2>Compte et synchronisation</h2>
      {mode !== 'newpass' && <div className="chips" role="tablist" style={{ marginBottom: 14 }}>
        <button type="button" aria-pressed={mode === 'signin'} onClick={() => go('signin')}>J'ai un compte</button>
        <button type="button" aria-pressed={mode === 'signup'} onClick={() => go('signup')}>Créer un compte</button>
      </div>}
      <p className="note">Connectez-vous pour sauvegarder vos dépenses et les retrouver sur tous vos appareils. Les dépenses déjà saisies sur cet appareil seront envoyées dans votre compte.</p>
      <form onSubmit={submit}>
        {mode !== 'newpass' && <div className="f"><label htmlFor="email">Adresse e-mail</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>}
        {mode !== 'reset' && <div className="f"><label htmlFor="pass">{mode === 'newpass' ? 'Nouveau mot de passe' : 'Mot de passe'}</label>
          <input id="pass" type="password" required minLength={mode === 'signin' ? undefined : 8}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={pass} onChange={(e) => setPass(e.target.value)} />
          {mode !== 'signin' && <div className="note">Au moins 8 caractères.</div>}</div>}
        {err && <p className="over">{err}</p>}
        {msg && <p>{msg}</p>}
        <div className="btns">
          <button className="btn pri" type="submit" disabled={busy}>{titles[mode]}</button>
          {mode === 'signin' && <button className="btn" type="button" onClick={() => go('reset')}>Mot de passe oublié</button>}
          {mode === 'reset' && <button className="btn" type="button" onClick={() => go('signin')}>Retour</button>}
        </div>
      </form>
    </div>);
}
