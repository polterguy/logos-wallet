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
> No account, no ads, no analytics, no tracking. The app talks only to the servers of the economies you add.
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

**Full description** (4000): the App Store description above. Play allows the same text.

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

**App Store "App Privacy": Data Not Collected.** Apple counts data as collected when it leaves the phone and the
developer or its partners keep it. The app sends nothing to us. What it sends goes to the LOGOS servers that a person
chooses to add, run by those economies.

The exception is the test economies, which AINIRO hosts. If a store reviewer or a person in the closed test uses them,
AINIRO's servers do keep their public key and transactions. If AINIRO runs economies for real users later, declare
instead: Financial Info, "Other financial info" (transactions), linked to the user's public key, used for App
Functionality, not used for tracking.

**Google Play Data safety:** no data collected and no data shared, with the same exception. Under "security practices",
say data is encrypted in transit (every server address must be https) and that people can ask for deletion, which for
the app means removing economies or deleting the app.

**Encryption (App Store export compliance):** `app.json` declares `usesNonExemptEncryption: false`. The app uses
encryption to sign transactions and to encrypt the user's own backup. That is usually exempt, but have it confirmed
before the first submission.

## Still to decide

- **Age.** Both stores tend to rate apps that move money as 17+ (Apple) or ask for a financial declaration (Google).
  Choose 17+ unless you have a reason not to.
- **Google's Financial features declaration.** Under "App content", say the app offers "other" financial features: a
  wallet for community currencies, with no lending, no investment and no conversion to real money.
- **Countries.** Start with the countries of the communities in the closed test.
