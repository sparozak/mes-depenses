import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/sync';
import { useSync } from '../lib/useSync';

export function Account() {
  const { status, lastSync, user, run } = useSync();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => setSent(false), [user]);

  if (!supabase)
    return (
      <div className="card"><h2>Compte et synchronisation</h2>
        <p className="note">Mode local : vos dépenses sont enregistrées sur cet appareil et l'app marche sans internet. La synchronisation entre appareils s'active dès que la base Supabase est configurée (voir le fichier LISEZMOI).</p></div>);

  async function signIn(ev: FormEvent) {
    ev.preventDefault();
    setErr('');
    const { error } = await supabase!.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: location.origin } });
    if (error) setErr("L'envoi du lien a échoué. Vérifiez l'adresse et votre connexion.");
    else setSent(true);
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
      </> : sent ? <p>Un lien de connexion a été envoyé à <b>{email}</b>. Ouvrez-le sur cet appareil pour activer la synchronisation.</p> : (
        <form onSubmit={signIn}>
          <p className="note">Connectez-vous pour sauvegarder vos dépenses et les retrouver sur tous vos appareils. Vous recevez un lien par e-mail, sans mot de passe. Les dépenses déjà saisies sur cet appareil seront envoyées dans votre compte.</p>
          <div className="f"><label htmlFor="email">Adresse e-mail</label><input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          {err && <p className="over">{err}</p>}
          <button className="btn pri" type="submit">Recevoir le lien de connexion</button>
        </form>)}
    </div>);
}
