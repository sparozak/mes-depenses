import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/sync';
import { useSync } from '../lib/useSync';

export function Account() {
  const { status, lastSync, user, run } = useSync();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setSent(false), [user]);

  if (!supabase)
    return (
      <div className="card"><h2>Compte et synchronisation</h2>
        <p className="note">Mode local : vos dépenses sont enregistrées sur cet appareil et l'app marche sans internet. La synchronisation entre appareils s'active dès que la base Supabase est configurée (voir le fichier LISEZMOI).</p></div>);

  async function signIn(ev: FormEvent) {
    ev.preventDefault();
    setErr('');
    const { error } = await supabase!.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: location.origin } });
    if (error) setErr("L'envoi a échoué. Vérifiez l'adresse et votre connexion, ou attendez une minute avant de réessayer.");
    else { setSent(true); setCode(''); }
  }

  /* Le code à 6 chiffres permet de se connecter dans l'app installée sur iPhone,
     dont le stockage est séparé de Safari (où s'ouvrirait le lien). */
  async function verify(ev: FormEvent) {
    ev.preventDefault();
    setErr(''); setBusy(true);
    const { error } = await supabase!.auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ''), type: 'email' });
    setBusy(false);
    if (error) setErr('Code incorrect ou expiré. Demandez un nouveau code.');
  }

  return (
    <div className="card"><h2>Compte et synchronisation</h2>
      {user ? <>
        <p>Connecté en tant que <b>{user.email}</b>.</p>
        <p className="note">{status === 'offline' ? 'Hors connexion : vos saisies sont gardées sur l’appareil et partiront au retour du réseau.'
          : status === 'error' ? 'La dernière synchronisation a échoué. Nouvel essai automatique.'
          : lastSync ? `Synchronisé à ${new Date(lastSync).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.` : 'Synchronisation en cours…'}</p>
        <div className="btns"><button className="btn" onClick={run}>Synchroniser maintenant</button>
          <button className="btn dan" onClick={() => supabase!.auth.signOut()}>Se déconnecter</button></div>
      </> : sent ? (
        <form onSubmit={verify}>
          <p>Un e-mail a été envoyé à <b>{email}</b>. Saisissez le code qu'il contient.</p>
          <div className="f"><label htmlFor="code">Code reçu par e-mail</label>
            <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} required value={code}
              onChange={(e) => setCode(e.target.value)} style={{ maxWidth: 200, letterSpacing: '0.2em', fontSize: 22 }} /></div>
          {err && <p className="over">{err}</p>}
          <div className="btns"><button className="btn pri" type="submit" disabled={busy}>Se connecter</button>
            <button className="btn" type="button" onClick={() => { setSent(false); setErr(''); }}>Changer d'adresse ou renvoyer</button></div>
          <p className="note">Sur ordinateur, vous pouvez aussi cliquer sur le lien de l'e-mail.</p>
        </form>) : (
        <form onSubmit={signIn}>
          <p className="note">Connectez-vous pour sauvegarder vos dépenses et les retrouver sur tous vos appareils. Vous recevez un code par e-mail, sans mot de passe. Les dépenses déjà saisies sur cet appareil seront envoyées dans votre compte.</p>
          <div className="f"><label htmlFor="email">Adresse e-mail</label><input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          {err && <p className="over">{err}</p>}
          <button className="btn pri" type="submit">Recevoir un code de connexion</button>
        </form>)}
    </div>);
}
