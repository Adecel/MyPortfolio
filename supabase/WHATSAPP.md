# Chat en direct ⇄ WhatsApp

Un visiteur écrit dans le chat du site → tu reçois le message sur ton WhatsApp.
Tu **glisses le message vers la droite (Répondre)** et tu écris → ta réponse s'affiche en direct dans le chat du visiteur.

Comment ça marche :

```
Site (bulle de chat) ──► Edge Function "chat" ──► API WhatsApp (Meta) ──► ton WhatsApp
Site ◄── Supabase Realtime ◄── Edge Function "whatsapp-webhook" ◄── Meta ◄── ta réponse
```

Les messages arrivent depuis un **numéro « bot »** fourni par Meta (gratuit), pas depuis ton propre numéro :
WhatsApp n'autorise pas un site à écrire à ta place sur ton numéro personnel.

---

## 1. Supabase : tables et fonctions (10 min)

1. **Tables** : *SQL Editor → New query*, colle tout [`chat.sql`](chat.sql), puis *Run*.
2. **Fonction `chat`** : *Edge Functions → Deploy a new function → Via Editor*.
   Nom : `chat`. Remplace le code par tout le contenu de [`functions/chat/index.ts`](functions/chat/index.ts), puis *Deploy*.
   Ensuite, dans la fonction → *Details* (ou *Settings*) → désactive **Enforce JWT verification** → *Save*.
3. **Fonction `whatsapp-webhook`** : pareil, avec le nom `whatsapp-webhook` et le contenu de
   [`functions/whatsapp-webhook/index.ts`](functions/whatsapp-webhook/index.ts). Désactive aussi **Enforce JWT verification**.

> Avec la ligne de commande, c'est une seule commande (le fichier `config.toml` désactive déjà la vérification JWT) :
> `npx supabase login` puis `npx supabase functions deploy --project-ref vgnoohedyccsfgetdqpq`

## 2. Meta : l'application WhatsApp (20 min)

1. Va sur https://developers.facebook.com → *My Apps* → **Create app**.
   Choisis le cas d'usage **« Connect with customers through WhatsApp »**, puis crée ou choisis un *Business portfolio*.
2. Dans l'app : **WhatsApp → API Setup**.
   - Meta te donne un **numéro de test** gratuit. Note le **Phone number ID** affiché juste en dessous.
   - Dans **To**, ajoute **ton numéro WhatsApp personnel** et valide-le avec le code reçu.
   - Clique **Send message** : tu dois recevoir « Hello World » sur WhatsApp. Si oui, tout est bon.
3. **Jeton permanent** (celui de la page API Setup expire au bout de 24 h) :
   https://business.facebook.com → *Settings* → *Users* → **System users** → *Add* (rôle Admin).
   - *Assign assets* : ton **app** (Full control) et ton **compte WhatsApp** (Full control).
   - **Generate new token** → choisis ton app, durée **Never**, permissions
     `whatsapp_business_messaging` et `whatsapp_business_management`. Copie le jeton.
4. **App secret** : dans l'app → *App settings → Basic* → **App secret** → *Show*. Copie-le.
5. **Modèle de message** (pour la règle des 24 h, voir plus bas) :
   *WhatsApp Manager → Message templates → Create template*
   - Catégorie : **Utility** · Nom : `nouveau_message` · Langue : **French**
   - Corps :
     `Nouveau message de {{1}} (#{{2}}) sur ton portfolio : {{3}} — Glisse ce message pour répondre.`
   - Exemples : `Marie`, `K7Q2`, `Bonjour, je voudrais un site web`
   - Envoie-le pour validation (souvent quelques minutes).

## 3. Relier les deux (5 min)

1. **Secrets** dans Supabase : *Edge Functions → Secrets* → ajoute :

   | Nom | Valeur |
   | --- | --- |
   | `WA_TOKEN` | le jeton permanent (étape 2.3) |
   | `WA_PHONE_NUMBER_ID` | le Phone number ID (étape 2.2) |
   | `WA_OWNER_NUMBER` | ton numéro WhatsApp, format international **sans +** ni espaces, ex. `27612345678` |
   | `WA_APP_SECRET` | l'App secret (étape 2.4) |
   | `WA_VERIFY_TOKEN` | un mot de passe que tu inventes, ex. `sakura-7f3k9q2m` |

2. **Webhook** dans Meta : *WhatsApp → Configuration → Webhook → Edit*
   - Callback URL : `https://vgnoohedyccsfgetdqpq.supabase.co/functions/v1/whatsapp-webhook`
   - Verify token : le même que `WA_VERIFY_TOKEN`
   - *Verify and save*, puis dans **Webhook fields**, abonne-toi à **messages**.

## 4. Tester

1. Ouvre le site, clique sur la bulle de chat en bas à droite, écris un message.
2. Il arrive sur ton WhatsApp depuis le numéro de test.
3. **Glisse-le vers la droite**, écris ta réponse, envoie. Le ✅ sur ton message confirme qu'elle est partie.
4. Elle s'affiche dans le chat du site, sans recharger la page.

---

## À savoir

- **Répondre à la bonne personne** :
  - glisse (Répondre) sur le message de cette personne, c'est le plus sûr ;
  - ou commence ton message par son code : `#K7Q2 Merci pour ton message !` ;
  - sans les deux, la réponse part à la **dernière** conversation active, et tu reçois une confirmation avec son nom.
- **La règle des 24 h de WhatsApp** : le numéro bot ne peut t'écrire librement que si tu lui as écrit dans les
  dernières 24 h. Sinon, le message est renvoyé automatiquement avec le modèle `nouveau_message` (étape 2.5).
  Les messages par modèle peuvent être facturés quelques centimes par Meta selon le pays.
  Les messages normaux dans les 24 h sont gratuits.
- Seuls les **messages texte** sont transmis au site (pas les photos ni les messages vocaux).
- **Anti-spam** : 5 messages par minute par visiteur, 5 nouvelles conversations par heure par adresse IP,
  et 1000 caractères maximum par message.
- La conversation est gardée dans le navigateur du visiteur. S'il revient plus tard, il retrouve tes réponses.
- Pour voir ou supprimer les conversations : *Table Editor → `chat_conversations` / `chat_messages`*.
