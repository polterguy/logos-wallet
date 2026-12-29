# Store listing

The texts for App Store Connect and the Google Play Console, with each store's character limit. Fill in the [brackets]
before the first submission. The privacy policy is [privacy-policy.md](privacy-policy.md): publish it at a public URL
first (its GitHub page works) and give that URL to both stores.

## Both stores

| Field              | Value                                                                    |
| ------------------ | ------------------------------------------------------------------------ |
| App name           | Logos Wallet                                                             |
| Category           | Finance                                                                  |
| Privacy policy URL | [public URL of privacy-policy.md]                                        |
| Support URL        | https://github.com/polterguy/logos-wallet/issues, or [AINIRO support page] |
| Marketing URL      | https://github.com/polterguy/logos-wallet                                |
| Contact email      | [support email]                                                          |
| Copyright          | [year] [AINIRO legal company name]                                       |

## App Store

**Subtitle** (30): `Community currencies, verified`

**Promotional text** (170, can change without a review):

> Hold, send and trade the currencies of the communities you belong to. Your phone checks every entry of every ledger
> itself, so no server can quietly change your balance.

**Keywords** (100, commas, no spaces):

`community currency,local currency,wallet,ledger,mutual credit,swap,governance,vote,cooperative,LOGOS`

**Description** (4000):

> Logos Wallet is the app for LOGOS, a protocol that lets a community run its own currency: a town, a cooperative, a
> market or a club. Hold, send and trade the currencies of the communities you belong to, vote on their proposals, and
> check their whole ledger on your phone.
>
> ONE WALLET FOR EVERY COMMUNITY
> One key works in every economy you join. Send money with a tap or a QR code, see your history, and see what
> everything you hold is worth in the currency you choose.
>
> YOUR PHONE CHECKS EVERYTHING
> Logos Wallet doesn't take a server's word for your balance. It downloads each economy's ledger and checks every
> signature, every hash and every balance from the very first entry. If a server ever changes its history, the app
> stops, shows you exactly what changed and keeps the evidence.
>
> YOUR KEY NEVER LEAVES YOUR PHONE
> Your key is kept in the phone's secure storage, and Face ID, Touch ID or your passcode confirms every payment and
> every vote. The app builds everything it signs itself, so it never signs something a server made up. Your backup is
> encrypted on the phone with a passphrase only you know.
>
> TRADE BETWEEN CURRENCIES
> Swap one community's currency for another's, directly with the other person, with no exchange in the middle. Each
> side locks its half under the same secret, so either both halves happen or the money goes back. Rates come from
> trades that really happened.
>
> RUN IT TOGETHER
> New money, new elders and moving to a new server are decided by vote. Elders vote and sign checkpoints from the app.
> People who run a LOGOS server can create an economy and manage it from the app too.
>
> PRIVATE BY DESIGN
> No account, no ads, no tracking. What you do in an economy goes only to LOGOS servers, never to an advertiser.
>
> OPEN SOURCE
> The app and the LOGOS protocol are open source, so anyone can check how they work.
>
> Logos Wallet is for community currencies run with LOGOS. It isn't a bank, a cryptocurrency exchange or an investment
> product, and it doesn't buy or sell any currency for money.

**What's New** (first version): `The first version of Logos Wallet.`

**Age rating:** answer No to every content question, which gives 4+, then set the age to [12+ or 17+, see below].

## Google Play

**Short description** (80): `Hold, send and trade community currencies. Your phone checks every ledger.`

**Full description** (4000): the App Store description above, but with "your fingerprint, face or screen lock"
instead of "Face ID, Touch ID or your passcode".

**Content rating:** fill in the IARC questionnaire: no violence, no user-generated content shown to others, no
gambling. Say yes to "digital purchases or currency exchange" only if the questionnaire asks about trading currencies.

## App Review notes (Apple) and app access (Google)

Both reviews need a way in, as the app does nothing without an economy and some money:

> Logos Wallet needs no account. To test it:
>
> 1. Open the app, tap "Restore from a backup", choose the file [review-wallet.lgb, link] and enter the passphrase
>    [passphrase]. This restores a test wallet that holds Test Coin.
> 2. The wallet is in "Evangeline Test Economy" (TEST), a test economy on our server
>    https://evangeline-team.us.ainiro.io/magic/modules/logos/v1. Its currency has no value and can't be bought or sold.
> 3. Send some TEST to any registered wallet, scan or show a QR code, see the ledger checked on the phone under Ledger,
>    and look at the proposals under Govern.
>
> To add a second economy, tap "Add an economy" and enter the server
> https://app.ainiro.io/magic/modules/logos/v1 and the id
> 8ad57f8b6194a26f1af4b208039706470701fbc71ef02577929c43b9728874c8 (Evangeline Test Economy B).
>
> LOGOS currencies are run by communities on their own servers. The app is not an exchange: it never converts any
> currency to or from real money, and it holds no one's money. It is open source: https://github.com/polterguy/logos-wallet

To prepare this, make a separate review wallet (never a founder's key), send it some TEST, save its backup and host the
file where reviewers can download it.

## Privacy answers

**App Store "App Privacy" (published in App Store Connect on 29 December 2026):** two types of data, both linked to the
user, used only for App Functionality, and not used for tracking:

- **Identifiers, User ID:** the wallet's public key.
- **Financial Info, Other Financial Info:** transfers and trades.

Apple counts data as collected when it leaves the phone and the developer or its partners keep it. Most of what the app
sends goes to LOGOS servers run by other people, but AINIRO hosts the test and review economies, and those servers keep
the public keys and transactions of the people who use them.

**Google Play Data safety (completed in Play Console on 29 December 2026, not yet sent for review):** the app does collect data by Google's definition, which is wider than
Apple's: anything that leaves the phone counts, even when it goes to someone else's server or is sent by a library.

Data collection and security:

| Question                                         | Answer                                             | Why                                                                                                          |
| ------------------------------------------------ | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Collects or shares any of the required types?    | Yes                                                | See the next table                                                                                           |
| All of it encrypted in transit?                  | Yes                                                | `isServerUrl` refuses anything but https, and Google says ML Kit uses HTTPS                                  |
| Methods of account creation                      | My app does not allow users to create an account   | A wallet is a key made on the phone, not an account with us                                                  |
| Can users log in with accounts created outside?  | Yes, "Other"                                       | Someone who runs a LOGOS server signs in with that server's username and password                            |
| A way to ask for deletion? (optional)            | No                                                 | A ledger entry can't be deleted, by us or by the person                                                      |

For "Other", the form asks how those accounts are created: "Optional, only for people who run their own LOGOS server. The
account is created on that server, not in the app. All other users need no account."

Data types. Everything not listed here is No. None of it is processed only ephemerally.

| Type                                               | What it is                                                                    | Collected | Shared | Required or optional | Purpose           |
| -------------------------------------------------- | ----------------------------------------------------------------------------- | --------- | ------ | -------------------- | ----------------- |
| Personal info: User IDs                            | The public key, and a server operator's username                              | Yes       | Yes    | Required             | App functionality |
| Financial info: Purchase history                   | Transfers and trades. Google's definition includes "transactions"             | Yes       | Yes    | Required             | App functionality |
| Financial info: Other financial info               | Amounts in trade locks and mint proposals                                     | Yes       | Yes    | Required             | App functionality |
| App activity: Other user-generated content         | The reason an elder writes on a proposal                                      | Yes       | Yes    | Optional             | App functionality |
| App activity: Other actions                        | Elders' votes and checkpoint signatures                                       | Yes       | Yes    | Optional             | App functionality |
| App activity: App interactions                     | ML Kit: scanner events, such as started or detected                           | Yes       | Yes    | Required             | Analytics         |
| App info and performance: Diagnostics              | ML Kit: phone model, Android version, app version, latency, error codes       | Yes       | Yes    | Required             | Analytics         |
| Device or other IDs                                | ML Kit: an identifier for the device or for this installation                 | Yes       | Yes    | Required             | Analytics         |

- **ML Kit** is Google's QR scanner, which `expo-camera` uses on Android. Google says it sends the data above for
  "diagnostics and usage analytics", doesn't send the pictures or what they contain, and documents no way to turn it off
  ([disclosure](https://developers.google.com/ml-kit/android-data-disclosure)). Without ML Kit the last three rows go
  away. On iOS, `expo-camera` reads QR codes with Apple's own framework.
- **Shared is Yes** because LOGOS servers belong to other people and a ledger is public. Google exempts sharing that a
  person starts and expects, so No could be defended for the first five rows, but "no data shared" would mislead people.
- **IP addresses** have no type of their own. The app doesn't use them to work out a location, so no location is declared.
- **Backups** are saved where the person chooses, encrypted with their passphrase, so they aren't declared.

**Encryption (App Store export compliance):** `app.json` leaves `usesNonExemptEncryption` out on purpose. `false` would
be wrong, and Apple refuses a build with `true` but no document code (error 90592, build 2). Without it, App Store
Connect asks about encryption for each build. Build with `--non-interactive`, so EAS doesn't ask and write `false` into
`app.json`. The app encrypts the user's own backup with standard algorithms (scrypt and AES-256-GCM) from its own
libraries, not with the encryption in iOS, so answer: standard algorithms, in addition to Apple's. Apple then wants a
French encryption declaration, but only if the app is offered in France ([Apple's
table](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption)).
So France is left out of the App Store countries until that declaration is approved.

## Still to decide

- **Age.** Both stores tend to rate apps that move money as 17+ (Apple) or ask for a financial declaration (Google).
  Choose 17+ unless you have a reason not to.
- **Google's Financial features declaration.** Under "App content", say the app offers "other" financial features: a
  wallet for community currencies, with no lending, no investment and no conversion to real money.
- **Countries.** Start with the countries of the communities in the closed test.
