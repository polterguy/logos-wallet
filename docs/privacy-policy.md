# Logos Wallet privacy policy

Last updated: 29 December 2026

Logos Wallet is an app for holding, sending and trading the currencies of LOGOS economies, which are currencies run by
communities. It is published by AINIRO.IO LTD, House 5, 6 Afroditis, Voroklini Tourist Area 7041, Cyprus ("we").
Questions about this policy go to thomas@ainiro.io.

The short version: the app sends nothing about you to us, unless you use an economy that we host. It has no account with
us, no advertising and no tracking. What you do in an economy is sent only to LOGOS servers, and a LOGOS ledger is public
by design. On Android, the QR scanner is made by Google and sends Google technical data about how it works.

## What stays on your phone

| What                                                    | Where                                                                       |
| ------------------------------------------------------- | --------------------------------------------------------------------------- |
| Your private key, any delegate keys, and trade secrets  | The iOS Keychain or Android Keystore. They never leave the phone unencrypted |
| Copies of the ledgers of the economies you added        | The app's own storage                                                       |
| Contacts: the names you give to other people's keys     | The app's own storage                                                       |
| Your settings, badges and the state of your trades      | The app's own storage                                                       |
| If you run a LOGOS server: your username and sign-in ticket | The ticket in the Keychain or Keystore, the username in the app's storage |

We don't receive any of this. The Android app turns off Android's automatic cloud backup, so its storage isn't copied to
Google either.

## What goes to LOGOS servers

Each economy lives on its own server, run by the community that runs that economy, or by someone it chose. The app
sends what you do only to the servers of the economies you add, and to the server addresses you type in. We don't run
those servers, unless you add an economy that we host ourselves, such as our test economies.

To show and check an economy, the app downloads its ledger. When you act in an economy, the app sends that server:

- your **public key**, when you register a wallet in that economy;
- the **transfers, votes, proposals and trade locks** you sign;
- for a trade, the ids of the two locks and the addresses of the two servers, so either server's claim relay can finish
  the trade while your phone is off.

These entries go into the economy's ledger, which **is public**: anyone can read it and check it, and that is what lets
your phone verify every balance. A ledger entry can't be changed or deleted afterwards. An economy's elders may later
"squash" old history, which deletes old transfers and trades from the server, but anyone who copied the ledger before
that still has them.

Your public key isn't your name. But anyone you pay, or who pays you, knows that the key is you, so treat your activity
in an economy as visible to the people in it.

Like any web server, a LOGOS server can see your IP address and the time of each request. What it does with them is up
to the people who run it. Their own privacy terms apply.

If you sign in as the operator of a LOGOS server, the app sends your username and password to that server, and only to
it, to get a sign-in ticket.

## What goes to Google on Android

To read QR codes, the Android app uses ML Kit, a scanner made by Google. The scanner works on your phone, and Google says
it doesn't send the camera's pictures, or what is in a code, to Google. It does send Google technical data, for
diagnostics and usage analytics:

- the phone's maker and model, and its Android version;
- the app's name and version;
- an identifier for the device or for this installation of the app;
- how the scanner ran: for example that it started or found a code, how long it took, its settings and any errors.

We don't receive this data, and we know of no way to turn it off. Google describes it in its
[ML Kit data disclosure](https://developers.google.com/ml-kit/android-data-disclosure), and the
[Google privacy policy](https://policies.google.com/privacy) applies to it. The iPhone and iPad app uses Apple's own
scanner instead.

## Backups

You can make a backup of your keys. The app encrypts it on your phone with a passphrase that only you know, and you
choose where to save the file, for example iCloud Drive, Google Drive or a computer. That service then holds the
encrypted file under its own terms. We never see the backup or the passphrase, and nobody can open the backup without
the passphrase. There is no way for us to recover it for you.

## Permissions

- **Camera**, to scan the QR codes of payments, economies and trades. Pictures aren't saved or sent anywhere. See
  "What goes to Google on Android" for the scanner itself.
- **Face ID, Touch ID, fingerprint or passcode**, to confirm payments and votes. Your phone checks this itself. The app
  never sees your face or fingerprint, only whether the check passed.
- **Network**, to reach the servers of your economies.
- **Background tasks**, so a trade can be finished, or your locked money refunded, while the app is closed.
- **Clipboard**: the app reads it only when you tap Paste, and writes to it only when you tap Copy.

## What we don't do

We don't build a profile of you. The app itself sends us no analytics and no crash reports, though Apple and Google may
show us install numbers, and crash reports from phones whose owners agreed to share them. We don't use advertising or
tracking, we don't sell data, and we don't combine anything with data from other apps or websites.

## Deleting your data

- Removing an economy in the app deletes its ledger copy from your phone. Deleting the app deletes everything on the
  phone, including your keys, so make sure you have a backup first.
- Entries you made in a ledger are public and can't be deleted by you or by us. Ask the people who run that economy
  what they keep, such as server logs.

## Children

The app isn't meant for children under 13, and we don't knowingly let them use it.

## Your rights

Data protection law, such as the GDPR, may give you rights to see, correct or delete personal data held about you. The
only data we hold through the app is what the economies we host keep. For data on a LOGOS server, contact the people who
run that economy. You can also complain to your data protection authority.

## Changes

We'll update this page when the app changes what it does with data, and change the date at the top.

## Open source

The app's source code is public at https://github.com/polterguy/logos-wallet, so anyone can check what it does.
