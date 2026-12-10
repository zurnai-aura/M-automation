# Beveiligde lokale MongoDB

## Ingericht op deze werkplek

`npm run db:setup-secure` maakt een **aparte** instance op `127.0.0.1:27018`, database `income_hub_private`. TLS is verplicht, de driver controleert de lokale CA en servernaam, SCRAM-SHA-256 authenticeert gebruikers. Een applicatieaccount krijgt uitsluitend readWrite op die database; een apart eigenaaraccount heeft beheerrechten en komt niet in de app-URI. Certificaten, sleutels en cryptografisch willekeurige wachtwoorden staan onder `.local/secure-mongo/` (directory 0700, credential-/keybestanden 0600). De genegeerde `.env` bevat de app-URI en CA-locatie; het script toont geen secrets.

De 21 bestaande acquisitiedossiers zijn overgenomen, zonder omzet, contactrechten of commerciële toestemming toe te voegen. Het script wijzigt de broninstance op 27017 niet: die bevat ook andere databases. De oude projectkopie blijft daar aanwezig en onbeveiligd. De nieuwe appdatabase is beveiligd; **de hele oude MongoDB-installatie is dat niet**. Afzonderlijke opschoning/beveiliging van die instance vereist inventarisatie van de andere gebruikers en databases. Niet zomaar alle lokale databases verwijderen of de globale daemon omconfigureren.

Het setupscript controleert een echte geauthenticeerde sessie, weigering van anoniem lezen (code 13) en weigering van admin-usersInfo met het appaccount. Een bereikbare ping is geen autorisatiebewijs. MONGODB_REQUIRE_AUTH=true laat de app stoppen als de server geen geauthenticeerde sessie rapporteert. Certificaatcontrole wordt niet uitgezet.

## Dagelijks gebruik en herstel

- Start/hercontroleer met `npm run db:setup-secure`; bestaande accounts/data worden behouden. Vereist lokaal geïnstalleerde Homebrew mongod en openssl. De daemon blijft lokaal draaien; geen publiek cloudaccount of abonnement aangemaakt.
- Stop eerst de API voordat je de dedicated database gecontroleerd afsluit. Gebruik het **eigen** `.local/secure-mongo/mongod.pid` na procescontrole; raak de globale MongoDB niet aan. Herstart via het setupscript.
- Draai één API/snapshotwriter tegelijk. Dit is nog geen transactionele multi-workeropslag. Auth/TLS vervangen geen autorisatiesysteem voor een publiek dashboard; dat mag nog niet extern beschikbaar worden.
- De certificaten zijn 365 dagen geldig vanaf setup. Vernieuw vóór vervaldatum met dezelfde private CA en SAN localhost/127.0.0.1, gecontroleerd onderhoud en een connectietest. Verwijder niet willekeurig de credentials of CA: daarmee kun je toegang verliezen.
- Wachtwoorden roteren via het aparte owneraccount, daarna alleen de lokale app-URI bijwerken en API herstarten. Commit nooit URI, ownerbestand, keys of `.local/`.
- Het eenmalige migratiebackupbestand is AES-256-GCM versleuteld; de sleutel staat in het private eigenaarbestand op dezelfde machine. Dit beperkt onbedoelde blootstelling van alleen het backupbestand, maar beschermt niet tegen een gecompromitteerde host. Het is geen doorlopende backupstrategie en geen MongoDB encryption-at-rest. Gebruik FileVault/versleutelde off-device backups en test herstel voordat echte klantgegevens worden opgeslagen.
- `npm run db:verify` hercontroleert rollen/TLS en herstelt de migratiebackup naar één tijdelijke collectie in dezelfde appdatabase, vergelijkt de inhoud en verwijdert uitsluitend die testcollectie. Geen productiesnapshot overschrijven. De oude backup blijft een momentopname en bevat geen latere productieprojecten.

Nieuwe checkout zonder brondata: de bronmigratie kan worden overgeslagen als de oude lokale bron niet bestaat. Een niet-bereikbare optionele bron mag het veilig opzetten van een lege database niet verhinderen. De app seedt dan haar bestaande duidelijk gelabelde demo naast lege echte CRM/financiële domeinen.

Bronnen: [MongoDB-authenticatie](https://www.mongodb.com/docs/manual/tutorial/enable-authentication/), [localhost-exception](https://www.mongodb.com/docs/manual/core/localhost-exception/), [TLS-configuratie](https://www.mongodb.com/docs/manual/tutorial/configure-ssl/), [ingebouwde database-rollen](https://www.mongodb.com/docs/manual/reference/built-in-roles/).
