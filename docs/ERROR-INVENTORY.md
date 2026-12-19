# Error inventory (generated — `node scripts/error-inventory.mjs`)

Every user-facing error, warning and refusal string in `src/`, found by pattern (thrown errors,
Result `error:`, `fail()`, toasts, Banners, copy tables). Input to E3 (`ERROR-STANDARDS.md`);
do not edit by hand, re-run the script.

Total 347: throw 163, result 76, copy 56, return 17, fail 11, toast 13, banner 11

| Where | Kind | Text | Action |
|---|---|---|---|
| `src/android/electron-shim.ts:88` | throw | safeStorage is not used on Android (wallets use Android Keystore). |  |
| `src/android/electron-shim.ts:89` | throw | safeStorage is not used on Android (wallets use Android Keystore). |  |
| `src/android/electron-shim.ts:91` | throw | No tray on Android (the notification is the tray). |  |
| `src/android/main.ts:58` | result | blocked channel ${String(ch)} |  |
| `src/android/main.ts:63` | result | no handler for ${ch} |  |
| `src/android/web-preload.ts:73` | throw | blocked event ${channel} |  |
| `src/cli/args.ts:36` | throw | --${name} must be a whole number from ${min} to ${max} |  |
| `src/cli/commands.ts:69` | throw | --basis must be per_gb or per_hour |  |
| `src/cli/commands.ts:77` | throw | No wallet. Run "wallet create" or "wallet import <file>". |  |
| `src/cli/commands.ts:78` | throw | Could not read the balances of ${ownerAddress()} right now (network or RPC busy). Try again in a moment. |  |
| `src/cli/commands.ts:94` | throw | wallet import <keyfile.json \| -> (- reads stdin) |  |
| `src/cli/commands.ts:99` | throw | no wallet |  |
| `src/cli/commands.ts:109` | throw | wallet send --to <address> [--tdvpn N] [--sol N] --yes |  |
| `src/cli/commands.ts:111` | throw | "${to}" is not a Solana wallet address. |  |
| `src/cli/commands.ts:112` | throw | --${k} must be a positive number |  |
| `src/cli/commands.ts:113` | throw | Give --tdvpn N and/or --sol N. |  |
| `src/cli/commands.ts:119` | throw | unknown: wallet ${sub} |  |
| `src/cli/commands.ts:132` | throw | device register [device-pubkey] [--home <dir>] (wallet required) |  |
| `src/cli/commands.ts:143` | throw | ${isAndroid() ? 'This phone' : 'This computer'} has no device key yet. Create it first with: devnet-dvpn daemon init. Then run device setup again. |  |
| `src/cli/commands.ts:166` | throw | no device recorded |  |
| `src/cli/commands.ts:171` | throw | unknown: device ${sub} |  |
| `src/cli/commands.ts:189` | throw | nodes ${sub} <node> |  |
| `src/cli/commands.ts:191` | throw | No such node. |  |
| `src/cli/commands.ts:196` | throw | nodes fav <node> |  |
| `src/cli/commands.ts:206` | throw | unknown: nodes ${sub} |  |
| `src/cli/commands.ts:212` | throw | cost <node> [--basis per_gb\|per_hour] [--units N] |  |
| `src/cli/commands.ts:220` | throw | connect <node> [--basis] [--units N] [--plan <subscription>] --yes |  |
| `src/cli/commands.ts:234` | throw | You do not hold that subscription. |  |
| `src/cli/commands.ts:239` | throw | No such node. |  |
| `src/cli/commands.ts:250` | throw | ${(err as Error).message}\n-> Another VPN (${rivals.join(', ')}) is on and is probably blocking this: turn it off, then connect again. |  |
| `src/cli/commands.ts:298` | throw | channels fund <channel> --tdvpn N --yes |  |
| `src/cli/commands.ts:321` | throw | plans roster <plan> |  |
| `src/cli/commands.ts:323` | throw | No plan ${a._[2]} on devnet. Run "plans list" to see the plans. |  |
| `src/cli/commands.ts:339` | throw | plans subscribe <plan> --yes |  |
| `src/cli/commands.ts:349` | throw | plans close <subscription> --yes |  |
| `src/cli/commands.ts:354` | throw | unknown: plans ${sub} |  |
| `src/cli/commands.ts:379` | throw | unknown: settle ${sub} |  |
| `src/cli/daemon-cmd.ts:55` | throw | create or import a wallet first |  |
| `src/cli/daemon-cmd.ts:63` | throw | Create or import a wallet, then run "device setup --yes": the service will not start without a funded, permitted device. |  |
| `src/cli/daemon-cmd.ts:73` | throw | Run "device setup --yes" first: the service will not start without a funded, permitted device. |  |
| `src/cli/daemon-cmd.ts:102` | throw | unknown DNS preset "${dns}": use ${Object.keys(DNS_PRESETS).join(', ')} or IP addresses |  |
| `src/cli/daemon-cmd.ts:105` | throw | --allow-lan must be true or false, not "${lan}" |  |
| `src/cli/daemon-cmd.ts:109` | throw | --${k} is for the desktop app; on Android use: split set / split routes |  |
| `src/cli/daemon-cmd.ts:159` | throw | unknown DNS preset "${dns}": use ${Object.keys(DNS_PRESETS).join(', ')} or IP addresses |  |
| `src/cli/daemon-cmd.ts:169` | throw | unknown: daemon ${sub} |  |
| `src/cli/info-cmd.ts:45` | throw | Third-party checks are turned off in settings. |  |
| `src/cli/info-cmd.ts:66` | throw | rpc set <url> [url...] |  |
| `src/cli/info-cmd.ts:68` | throw | Not accepted (https only; http only for 127.0.0.1): ${bad.map(redactUrls).join(', ')} |  |
| `src/cli/info-cmd.ts:85` | throw | settings set key=value ... |  |
| `src/cli/info-cmd.ts:88` | throw | unknown setting "${k}". Known: ${Object.keys(DEFAULT_SETTINGS).join(', ')} |  |
| `src/cli/info-cmd.ts:95` | throw | The value for ${rejected.join(', ')} is not allowed, so it was left unchanged. |  |
| `src/cli/info-cmd.ts:105` | throw | unknown: settings ${a._[1]} |  |
| `src/cli/info-cmd.ts:128` | throw | --browser must be edge or chrome |  |
| `src/cli/info-cmd.ts:131` | throw | The current session has no SOCKS endpoint (only V2Ray/Xray sessions do). Nothing was opened. |  |
| `src/cli/info-cmd.ts:136` | throw | unknown: proxy ${sub} |  |
| `src/cli/info-cmd.ts:139` | throw | The current session has no SOCKS endpoint (only V2Ray/Xray sessions do). Nothing was changed. |  |
| `src/cli/keystore.ts:26` | throw | Windows cannot encrypt a wallet for this logon (no password session, e.g. an SSH key login). Use a key file instead: --keyfile <path> or DVPN_KEYFILE. |  |
| `src/cli/keystore.ts:28` | throw | Windows wallet encryption failed: ${(err as Error).message.split('\n')[0]} |  |
| `src/cli/keystore.ts:38` | throw | A --keyfile wallet is read-only. Unset DVPN_KEYFILE to import or create a wallet. |  |
| `src/cli/keystore.ts:39` | throw | A --keyfile wallet is never deleted by this CLI. |  |
| `src/cli/keystore.ts:77` | throw | Android Keystore did not return the wallet it sealed. Nothing was saved. |  |
| `src/cli/poll-cmd.ts:22` | throw | unknown job "${s}". Jobs: ${POLL_JOB_NAMES.join(', ')} |  |
| `src/cli/poll-cmd.ts:34` | throw | poll set <job>=<seconds> … |  |
| `src/cli/poll-cmd.ts:40` | throw | ${job} must be a whole number of seconds from ${POLL_JOBS[job].min} to ${POLL_JOBS[job].max} |  |
| `src/cli/poll-cmd.ts:56` | throw | ${runs.filter((r) => !r.ok).map((r) => r.name).join(', ')} failed. |  |
| `src/cli/poll-cmd.ts:78` | throw | a job broke its cadence |  |
| `src/cli/poll-cmd.ts:79` | throw | unknown: poll ${sub} |  |
| `src/cli/split-android-cmd.ts:29` | throw | split routes all\|include\|exclude [address\|network…] |  |
| `src/cli/split-android-cmd.ts:40` | throw | unknown: split ${sub} |  |
| `src/cli/split-android-cmd.ts:42` | throw | split set all\|include\|exclude [package…] |  |
| `src/cli/split-cmd.ts:50` | throw | split status \| apps [--search TEXT] |  |
| `src/cli/test-cmd.ts:21` | throw | test run <node…> \| --online |  |
| `src/cli/test-cmd.ts:88` | throw | unknown: test ${sub} |  |
| `src/core/app/device-setup.ts:96` | throw | Disconnect first: this computer is using a deposit right now. Deposits still settle and refund to your wallet after you remove the device. |  |
| `src/core/app/device-setup.ts:98` | throw | This device has no spending permission to remove. |  |
| `src/core/app/wallet-status.ts:69` | copy | The device is low on SOL for fees. Top it up in Wallet. |  |
| `src/core/app/wallet-status.ts:70` | copy | Your wallet has under 1 tDVPN. Deposits will fail until you add more. |  |
| `src/core/app/wallet-status.ts:71` | copy | The device spending limit is almost used up. Raise it in Wallet. |  |
| `src/core/chain/amounts.ts:27` | throw | "${amount}" is not a tDVPN amount. Use a number like 2.5. |  |
| `src/core/chain/amounts.ts:29` | throw | A tDVPN amount has at most ${TOKEN_DECIMALS} decimals; "${amount}" has more. |  |
| `src/core/chain/amounts.ts:31` | throw | The tDVPN amount "${amount}" is too large. |  |
| `src/core/chain/amounts.ts:38` | throw | "${amount}" is not a SOL amount. Use a number like 0.05. |  |
| `src/core/chain/amounts.ts:40` | throw | SOL has 9 decimals, got "${amount}" |  |
| `src/core/chain/builders.ts:154` | throw | fund_channels: duplicate channel |  |
| `src/core/chain/errors.ts:94` | return | This would leave an account below Solana's minimum balance (about 0.001 SOL). Send a little less. |  |
| `src/core/chain/idl.ts:69` | throw | IDL has no account ${pascal} |  |
| `src/core/chain/program.ts:41` | throw | id must be 32 bytes, got ${buf.length} |  |
| `src/core/chain/program.ts:91` | throw | Config account ${addr.toBase58()} not found on ${PROGRAM_ID.toBase58()} |  |
| `src/core/chain/tx.ts:58` | throw | ${label}: no instructions |  |
| `src/core/chain/tx.ts:115` | copy | Transaction ${signature} failed. |  |
| `src/core/chain/tx.ts:120` | throw | ${label}: transaction ${signature} expired before confirmation. |  |
| `src/core/chain/tx.ts:130` | throw | ${label}: sent but not confirmed within ${CONFIRM_TIMEOUT_MS / 1000}s (signature ${signature}); it may still land, so check again before retrying${lastReadError ? |  |
| `src/core/chain/tx.ts:145` | throw | Signed transaction fee payer does not match your wallet. |  |
| `src/core/chain/tx.ts:148` | throw | Transaction calls a program the app does not accept: ${pid ? pid.toBase58() : '?'} |  |
| `src/core/chain/tx.ts:150` | throw | Address lookup tables are not accepted. |  |
| `src/core/daemon/config.ts:53` | throw | value contains a quote or newline: ${JSON.stringify(s)} |  |
| `src/core/daemon/config.ts:137` | throw | Kill switch must be off, on or persist. |  |
| `src/core/daemon/config.ts:138` | throw | Basis must be per_gb or per_hour. |  |
| `src/core/daemon/config.ts:139` | throw | Whole device must be true or false. |  |
| `src/core/daemon/config.ts:140` | throw | DNS mode must be one of ${modes.join(', ')} |  |
| `src/core/daemon/config.ts:141` | throw | DNS needs 1 to 4 servers. |  |
| `src/core/daemon/config.ts:142` | throw | ${d} is not an IP address. |  |
| `src/core/daemon/config.ts:145` | throw | The deposit must be a positive whole number. |  |
| `src/core/daemon/config.ts:147` | throw | ${k} must be a whole number (0 = the node's minimum) |  |
| `src/core/daemon/config.ts:154` | throw | ${k} has characters a URL cannot hold (spaces, quotes, backslashes) |  |
| `src/core/daemon/config.ts:159` | throw | ${k} is not a URL: ${(err as Error).message} |  |
| `src/core/daemon/config.ts:161` | throw | ${k} must use ${proto}//. |  |
| `src/core/daemon/config.ts:162` | throw | ${k} needs a real host name, got "${u.hostname}" |  |
| `src/core/daemon/config.ts:171` | throw | Split mode must be off, include or exclude. |  |
| `src/core/daemon/config.ts:172` | throw | Split apps and routes must be lists. |  |
| `src/core/daemon/config.ts:173` | throw | Too many split apps or routes (64 apps, 256 routes). |  |
| `src/core/daemon/config.ts:175` | throw | Split app path contains a quote or newline: ${JSON.stringify(a)} |  |
| `src/core/daemon/config.ts:177` | throw | Split app must be a full path: ${a} |  |
| `src/core/daemon/config.ts:178` | throw | Split app must be an .exe file: ${a} |  |
| `src/core/daemon/config.ts:180` | throw | Split route must be an IP address or range like 10.0.0.0/8, not a name (sites behind a CDN change addresses): ${r} |  |
| `src/core/daemon/config.ts:181` | throw | Split include/exclude needs at least one app or route. |  |
| `src/core/daemon/flags.ts:8` | throw | --escrow must be a positive tDVPN amount, e.g. 2.5 |  |
| `src/core/daemon/flags.ts:14` | throw | --${name} must be a whole number (0 = the node's minimum) |  |
| `src/core/daemon/flags.ts:23` | throw | --${name} must be true or false, got "${raw}" |  |
| `src/core/daemon/link-copy.ts:6` | return | This app is not allowed to talk to the VPN service. Reinstall the service to fix its permissions. |  |
| `src/core/daemon/link-copy.ts:8` | return | The VPN service did not answer in time. |  |
| `src/core/daemon/link-copy.ts:10` | return | The VPN service is not running. |  |
| `src/core/daemon/link-copy.ts:12` | return | The VPN service could not be reached. |  |
| `src/core/nodes/nodeapi.ts:21` | throw | domain ${tag} exceeds 32 bytes |  |
| `src/core/pricing/cost.ts:53` | return | Not enough tDVPN: this deposit needs ${tdvpn(p.escrow)}. |  |
| `src/core/pricing/cost.ts:55` | return | Your spending approval is lower than this deposit. Raise it in Wallet → Device. |  |
| `src/core/pricing/cost.ts:56` | return | This device's spending limit is lower than this deposit. Raise it in Wallet → Device. |  |
| `src/core/pricing/cost.ts:58` | return | This device needs a little SOL (0.005) for network fees and the deposit account. Top it up in Wallet → Device. |  |
| `src/core/quality/quality.ts:96` | result | No IP service answered (${errors.join('; ')}) |  |
| `src/core/quality/quality.ts:114` | result | Speed test failed (${errors.join('; ')}) |  |
| `src/core/quality/socks.ts:21` | fail | SOCKS ${endpoint}: no answer within ${timeoutMs} ms. |  |
| `src/core/quality/socks.ts:26` | fail | SOCKS ${endpoint}: not a no-auth SOCKS5 proxy. |  |
| `src/core/quality/socks.ts:34` | fail | SOCKS ${endpoint}: could not reach ${host}:${port} (reply ${buf[1]}) |  |
| `src/core/quality/socks.ts:36` | fail | SOCKS ${endpoint}: bad reply address type ${buf[3]} |  |
| `src/core/quality/socks.ts:45` | fail | SOCKS ${endpoint}: ${err.message} |  |
| `src/core/session/setup-gate.ts:18` | return | This device needs a little SOL for transaction fees (has ${sol(lamports)}, needs ${sol(DEVICE_MIN_LAMPORTS)}). |  |
| `src/core/session/state.ts:59` | copy | Disconnected. | Add funds and reconnect |
| `src/core/session/state.ts:60` | copy | Your deposit ran out. | Add funds and reconnect |
| `src/core/session/state.ts:61` | copy | Connection to the server was lost. | Reconnect |
| `src/core/session/state.ts:62` | copy | The server ended the session. | Pick another server |
| `src/core/session/state.ts:63` | copy | The payment channel was closed. | Reconnect with a new deposit |
| `src/core/session/state.ts:64` | copy | Your deposit is closing, so the session ended. | Connect with a new deposit |
| `src/core/session/state.ts:65` | copy | The channel's closing period ended. | View plans |
| `src/core/session/state.ts:66` | copy | Disconnected. | View plans |
| `src/core/session/state.ts:68` | copy | You've used this plan's data. | View plans |
| `src/core/session/state.ts:69` | copy | Your plan access expired. Connect again to renew it. | Reconnect |
| `src/core/session/state.ts:70` | copy | This server is no longer on your plan right now. | Pick another server |
| `src/core/session/state.ts:71` | copy | This session was replaced by a newer one. | Pick another server |
| `src/core/session/state.ts:72` | copy | The server counted more data than this device did, so the app stopped paying it. | Pick another server |
| `src/core/session/state.ts:73` | copy | The tunnel stopped responding, so the session ended. The unused deposit comes back when it closes. | Reconnect |
| `src/core/session/state.ts:74` | copy | The VPN service restarted. | Reconnect |
| `src/core/session/state.ts:75` | copy | The VPN service is stopping. |  |
| `src/core/session/state.ts:85` | copy | Not enough credit left on this plan or deposit. | Add funds |
| `src/core/session/state.ts:86` | copy | Your plan allows a limited number of devices at once, or the server is full. Disconnect one first. | Pick another server |
| `src/core/session/state.ts:87` | copy | This server isn't available on your plan right now. | Pick another server |
| `src/core/session/state.ts:88` | copy | Your plan doesn't include this server, or it expired. | Pick another server |
| `src/core/session/state.ts:91` | copy | Your plan couldn't give this server access. Its data may already be shared out to the servers you use, or the plan provider is not answering. | Pick a server you already use |
| `src/core/session/state.ts:92` | copy | This device is not allowed to spend for your wallet yet. | Set up device |
| `src/core/session/state.ts:93` | copy | Deposit too small for this server's minimum. | Increase deposit |
| `src/core/session/state.ts:94` | copy | Deposit too small for this server's minimum. | Increase deposit |
| `src/core/session/state.ts:95` | copy | The server restarted since your deposit was made. | Reconnect with a new deposit |
| `src/core/session/state.ts:96` | copy | The server refused the payment terms. | Pick another server |
| `src/core/session/state.ts:97` | copy | The server is busy. | Retry later |
| `src/core/session/state.ts:98` | copy | The app could not sign the payment. Send a problem report from Diagnostics. | Report |
| `src/core/session/state.ts:99` | copy | The server expects a different payment mode. Send a problem report from Diagnostics. | Report |
| `src/core/session/state.ts:100` | copy | The server expects a different payment mode. Send a problem report from Diagnostics. | Report |
| `src/core/session/state.ts:122` | copy | Connecting stopped because you disconnected. If a deposit was already sent, its unused part comes back when it closes (settle). | Connect again |
| `src/core/session/state.ts:125` | copy | A VPN session is already running (started from the command line or another window). Disconnect it first, then connect again. Nothing was paid. | Disconnect |
| `src/core/session/state.ts:129` | copy | Another program on this computer is using ${busy[1] ? | Try another protocol |
| `src/core/session/state.ts:134` | copy | This server's protocol isn't installed on this computer. | Pick another server |
| `src/core/session/state.ts:138` | copy | This server failed its identity check: its signed details don't match its listing. It may run an older version. Nothing was paid. | Pick another server |
| `src/core/session/state.ts:143` | copy | This server billed more than this device measured, so the app won't pay it again from this deposit. Nothing more was paid. Pick another server; settling returns what is left of this deposit. | Pick another server |
| `src/core/session/state.ts:144` | copy | This server's price changed since you paid the deposit. Nothing more was paid. Pick another server, or settle and reconnect at the new price. | Pick another server |
| `src/core/session/state.ts:145` | copy | The VPN service could not turn on the kill switch for this connection, so it stopped. Try again, or turn the kill switch off in Settings. | Retry |
| `src/core/session/state.ts:148` | copy | Hysteria2 couldn't reach this server. The server may be down, or this network may block UDP or allow only small packets; a server with another protocol usually works. The unused deposit comes back when it closes. | Try another protocol |
| `src/core/session/state.ts:149` | copy | The server accepted the deposit but the tunnel didn't come up. The server may be down, or your network may block this protocol (WireGuard, AmneziaWG and Hysteria2 need UDP). The unused deposit comes back when it closes. | Try another server or protocol |
| `src/core/session/state.ts:150` | copy | This device is out of SOL for network fees. | Top up device |
| `src/core/session/state.ts:153` | copy | Your deposit with this server is still being confirmed by the network. Try again in a few minutes; you will not pay twice. Or pick another server now. | Pick another server |
| `src/core/session/state.ts:157` | copy | This network intercepted the connection to the Solana network (a login page, proxy or filter). Nothing was paid. Try another network, or set your own RPC endpoint in Settings. | Retry |
| `src/core/session/state.ts:159` | copy | This server isn't answering right now, so nothing was paid. Pick another server, or try again in a few minutes. | Pick another server |
| `src/core/session/state.ts:161` | copy | The Solana network endpoint didn't answer in time, so nothing was paid. Try again in a minute, or add your own RPC endpoint in Settings. | Retry |
| `src/core/session/state.ts:162` | copy | The server didn't answer in time. | Retry |
| `src/core/session/state.ts:163` | copy | The payment transaction was rejected by the network program. | Try stream payment |
| `src/core/session/state.ts:166` | copy | The VPN service's Solana RPC endpoint has run out of credit. Set another endpoint in Settings → VPN service → RPC. | Open settings |
| `src/core/session/state.ts:167` | copy | The Solana network endpoint is rate-limiting requests. Wait a minute and try again, or add your own RPC endpoint in Settings. | Retry |
| `src/core/session/state.ts:170` | copy | The server had a problem starting your session. Your deposit with it is kept and will be used when you try again. Try again in a minute, or pick another server. | Retry |
| `src/core/session/state.ts:171` | copy | The VPN service is not running. | Open diagnostics |
| `src/core/session/state.ts:172` | copy | Something went wrong. Retry. | Retry |
| `src/core/session/state.ts:249` | return | Split tunnelling works with the kill switch off on this version. Every app uses the VPN. |  |
| `src/core/session/state.ts:251` | return | Split tunnelling needs a newer VPN service. Every app uses the VPN. |  |
| `src/core/session/state.ts:252` | return | Turn on "Whole computer" for V2Ray and Xray to use split tunnelling. Until then only apps set to use the proxy use the VPN. |  |
| `src/core/session/state.ts:261` | return | Split tunnelling needs a newer VPN service. Every app uses the VPN. |  |
| `src/core/session/state.ts:264` | return | Split tunnelling is not available for this server. Every app uses the VPN. |  |
| `src/core/session/state.ts:270` | return | The kill switch does not work with ${name} on Windows yet: it blocks the VPN itself. Turn the kill switch off in Settings, or pick a Hysteria2, V2Ray or Xray server. Nothing was paid. |  |
| `src/core/wallet/keys.ts:44` | throw | The derivation path "${path}" must start with m/, like m/44'/501'/0'/0'. |  |
| `src/core/wallet/keys.ts:47` | throw | Every derivation path segment must be hardened (end with '), unlike "${seg}". |  |
| `src/core/wallet/keys.ts:71` | throw | That key file is not valid JSON: ${(err as Error).message} |  |
| `src/core/wallet/keys.ts:74` | throw | That key file is not a Solana key (expected a JSON array of 64 numbers, as written by solana-keygen). |  |
| `src/core/wallet/keys.ts:100` | throw | Paste a recovery phrase, a key file, or a private key. |  |
| `src/core/wallet/keys.ts:103` | throw | That recovery phrase is not valid. Check the words and their order. |  |
| `src/core/wallet/keys.ts:110` | throw | That private key is not valid base58: ${(err as Error).message} |  |
| `src/core/wallet/keys.ts:114` | throw | A private key is 64 bytes (got ${raw.length}). |  |
| `src/main/daemon/manager.ts:325` | result | The VPN service is missing from this install. Reinstall the app. |  |
| `src/main/daemon/manager.ts:329` | result | A half-finished setup exists. Remove it from Settings → Advanced and start again. |  |
| `src/main/daemon/manager.ts:335` | result | Could not set up the VPN service. Try again, or send the log from Diagnostics (${(err?.message ?? String(stderr)).slice(0, 300)}). |  |
| `src/main/daemon/manager.ts:342` | result | Could not set up the VPN service. Try again, or send the log from Diagnostics (unreadable output: ${(parseErr as Error).message}). |  |
| `src/main/daemon/manager.ts:351` | result | Initialise the device first. |  |
| `src/main/daemon/manager.ts:389` | result | The VPN service is missing from this install. Reinstall the app. |  |
| `src/main/daemon/manager.ts:394` | result | Could not read the service's device key (${(err?.message ?? String(stderr)).trim().slice(0, 160)}). Enter its address instead. |  |
| `src/main/daemon/manager.ts:398` | result | The service home has no device key. |  |
| `src/main/daemon/manager.ts:400` | result | Could not read the service's device key (unreadable output: ${(parseErr as Error).message}). Enter its address instead. |  |
| `src/main/daemon/manager.ts:408` | throw | The device must be a Solana address (base58). |  |
| `src/main/daemon/manager.ts:451` | result | Could not create this phone's VPN key (${(err?.message ?? String(stderr)).trim().slice(0, 160)}). Restart the app and try device setup again. |  |
| `src/main/daemon/manager.ts:458` | result | Could not create this phone's VPN key (unreadable output: ${(parseErr as Error).message}). Restart the app and try device setup again. |  |
| `src/main/daemon/settings.ts:94` | result | This app cannot read the VPN service settings on this account. Run the app once as administrator or re-run setup. |  |
| `src/main/host.ts:31` | throw | host not initialised |  |
| `src/main/ipc.ts:58` | result | Confirm first. |  |
| `src/main/ipc.ts:71` | throw | invalid input |  |
| `src/main/ipc.ts:80` | throw | only https links open externally |  |
| `src/main/ipc.ts:97` | throw | Unknown server. |  |
| `src/main/ipc.ts:124` | result | That is not a device address. |  |
| `src/main/ipc.ts:128` | result | This device can still pay for sessions. Remove its permission first; then its deposits can be settled here. |  |
| `src/main/ipc.ts:151` | result | Third-party checks are off in Settings. |  |
| `src/main/ipc.ts:152` | result | Third-party checks are off in Settings. |  |
| `src/main/ipc.ts:171` | result | Cancelled. |  |
| `src/main/ipc.ts:178` | result | This session has no SOCKS endpoint (only V2Ray/Xray sessions do). Nothing was changed. |  |
| `src/main/ipc.ts:190` | result | This session has no SOCKS endpoint (only V2Ray/Xray sessions do). Nothing was opened. |  |
| `src/main/ipc.ts:198` | result | Cancelled. |  |
| `src/main/ipc.ts:209` | result | Cancelled. |  |
| `src/main/ipc.ts:210` | result | That file is too large to be a key file. |  |
| `src/main/ipc.ts:223` | result | Enter the full endpoint URL, including its API key, or leave it unchanged. |  |
| `src/main/ipc.ts:230` | result | Set up a wallet first. |  |
| `src/main/ipc.ts:245` | result | Finish device setup first: the service will not start without it. |  |
| `src/main/ipc.ts:264` | result | That is not a device address. |  |
| `src/main/ipc.ts:276` | throw | invalid spend limit |  |
| `src/main/ipc.ts:284` | throw | invalid server list |  |
| `src/main/platform/android-bridge.ts:14` | throw | The Android app bridge is not available (DVPN_APP_BRIDGE unset): run this CLI from the app. |  |
| `src/main/platform/android-bridge.ts:59` | throw | Android app bridge sent an unreadable reply: ${(err as Error).message} |  |
| `src/main/platform/android-bridge.ts:66` | throw | Android Keystore could not encrypt the wallet: ${r.error ?? 'no data'} |  |
| `src/main/platform/android-bridge.ts:72` | throw | Android Keystore could not decrypt the wallet (was the app reinstalled?): ${r.error ?? 'no data'} |  |
| `src/main/scheduler.ts:190` | throw | No background job "${name}" (the session poll runs only during a session). |  |
| `src/main/services/activity.ts:50` | result | The VPN service is not running. |  |
| `src/main/services/activity.ts:96` | result | Set up a wallet first. |  |
| `src/main/services/activity.ts:99` | result | Enter an amount. |  |
| `src/main/services/activity.ts:102` | result | That deposit was not found on the network (it may already be closed). |  |
| `src/main/services/activity.ts:103` | result | That deposit is not yours. |  |
| `src/main/services/activity.ts:104` | result | That deposit is closing; it cannot be topped up. |  |
| `src/main/services/cli-exec.ts:77` | result | PowerShell is Windows-only; run the CLI from your terminal. |  |
| `src/main/services/connect-checks.ts:49` | result | Disconnect the current session first. |  |
| `src/main/services/connect-checks.ts:51` | result | That server is not on the network any more. | Pick another server |
| `src/main/services/connect-checks.ts:52` | result | That server has not checked in recently. Pick another. | Pick another server |
| `src/main/services/connect-checks.ts:54` | result | ${probe.error ?? 'Server check failed'}. Nothing was paid. | Pick another server |
| `src/main/services/connect-checks.ts:61` | result | The OpenVPN network adapter is missing and could not be added back (${fixed.detail}). Repair drivers, then connect again. Nothing was paid. | Open diagnostics |
| `src/main/services/connect-checks.ts:66` | result | This server does not sell ${req.basis === 'per_gb' ? 'per GB' : 'per hour'}. |  |
| `src/main/services/connection.ts:91` | throw | cancelled |  |
| `src/main/services/connection.ts:147` | result | Confirm the cost first. |  |
| `src/main/services/connection.ts:149` | fail | Set up a wallet first. |  |
| `src/main/services/connection.ts:163` | fail | The VPN service is not running. |  |
| `src/main/services/connection.ts:166` | fail | Finish device setup first. |  |
| `src/main/services/connection.ts:183` | fail | You left the old server, but your internet has not come back yet, so nothing was paid for the new one. Wait a moment and connect again. |  |
| `src/main/services/connection.ts:193` | fail | This plan gives access on ${servers}, and you already use ${limit.max === 1 ? 'it' : 'them'}. Connect to one of those, or get another plan. |  |
| `src/main/services/connection.ts:255` | fail | ${copy.message} Another VPN (${rivals.join(', ')}) is on and is probably blocking this: turn it off, then connect again. |  |
| `src/main/services/connection.ts:323` | toast | Cancel came too late: the connection is up. Press Disconnect to end it. |  |
| `src/main/services/connection.ts:432` | result | DNS could not be restored. | Restore network |
| `src/main/services/connection.ts:438` | result | Your internet may not work. | Restore network |
| `src/main/services/connection.ts:558` | result | The VPN service is not answering. Restart Windows, then press Restore network again. |  |
| `src/main/services/device-topup.ts:25` | toast | Sent this device ${sol(lamports)} SOL from your wallet for network fees. |  |
| `src/main/services/node-test.ts:115` | result | Pick at least one server. |  |
| `src/main/services/node-test.ts:116` | result | At most ${MAX_NODES_PER_RUN} servers per run. |  |
| `src/main/services/node-test.ts:128` | result | Confirm the spend limit first. |  |
| `src/main/services/node-test.ts:129` | result | A test run is already going. |  |
| `src/main/services/node-test.ts:130` | result | Disconnect first: a test uses the VPN service, which runs one session at a time. |  |
| `src/main/services/node-test.ts:132` | result | Set up a wallet first. |  |
| `src/main/services/node-test.ts:136` | result | These servers can lock up to ${plan.data.estimateText} in deposits, over your limit of ${tdvpn(req.maxSpend)} tDVPN. Raise the limit or pick fewer servers. |  |
| `src/main/services/node-test.ts:172` | throw | That server is not on the network any more. |  |
| `src/main/services/node-test.ts:177` | throw | This server sells neither per GB nor per hour. |  |
| `src/main/services/nodes.ts:63` | throw | "${address}" is not a server address. |  |
| `src/main/services/plans.ts:45` | throw | This plan's provider is not answering right now, so its server list can't be shown. Try again later or pick another plan. |  |
| `src/main/services/plans.ts:47` | throw | Could not read this plan's server list: ${msg.split('\n')[0]} |  |
| `src/main/services/plans.ts:52` | result | Confirm the price first. |  |
| `src/main/services/plans.ts:54` | result | Set up a wallet first. |  |
| `src/main/services/plans.ts:56` | result | That plan is not listed any more. |  |
| `src/main/services/plans.ts:57` | result | This plan's provider is not active. |  |
| `src/main/services/plans.ts:71` | result | Set up a wallet first. |  |
| `src/main/services/plans.ts:73` | result | Subscription not found. |  |
| `src/main/services/settlement.ts:56` | throw | That is ${isAndroid() ? 'this phone' : 'this computer'}'s device: leave out --device. |  |
| `src/main/services/settlement.ts:96` | result | Settlement is already running. |  |
| `src/main/services/settlement.ts:101` | result | Set up a wallet first. |  |
| `src/main/services/settlement.ts:132` | toast | Settlement: ${sigs.length} transaction${sigs.length > 1 ? 's' : ''} confirmed. |  |
| `src/main/services/settlement.ts:181` | result | Set up a wallet first. |  |
| `src/main/services/settlement.ts:183` | result | Nothing to refund. |  |
| `src/main/services/wallet.ts:53` | result | Create or import a wallet first (wallet create / wallet import). |  |
| `src/main/services/wallet.ts:54` | result | ${isAndroid() ? 'This phone' : 'This computer'} has no device key yet. Create it on the Welcome screen first. |  |
| `src/main/services/wallet.ts:64` | result | The VPN service has no device key yet. |  |
| `src/main/services/wallet.ts:82` | result | No device is set up. |  |
| `src/main/services/wallet.ts:100` | result | That is not a device address. |  |
| `src/main/services/wallet.ts:101` | result | That is ${isAndroid() ? 'this phone' : 'this computer'}'s device: run device revoke without --device. |  |
| `src/main/services/wallet.ts:123` | result | Confirm the transfer first. |  |
| `src/main/services/wallet.ts:124` | result | That is not a Solana wallet address. |  |
| `src/main/services/wallet.ts:127` | result | Enter an amount. |  |
| `src/main/store.ts:14` | throw | store not initialised |  |
| `src/main/system/browser.ts:29` | throw | "${endpoint}" is not a local SOCKS endpoint. |  |
| `src/main/system/browser.ts:48` | throw | On Android the VPN already covers your browser: pick it under Settings → Split tunnelling. A separate proxied browser is a desktop feature. |  |
| `src/main/system/dns-probe.ts:66` | return | None of these DNS servers answered from this computer (${rows.map((r) => r.server).join(', ')}): names may not resolve in a session. Choose another, e.g. "daemon set --dns cloudflare --yes". |  |
| `src/main/system/drivers.ts:135` | result | Some parts of the app are missing. Reinstall the app. |  |
| `src/main/system/drivers.ts:137` | result | Drivers are installed by the Windows app only. |  |
| `src/main/system/elevate.ts:18` | throw | refusing unsafe argument for elevated step: ${s} |  |
| `src/main/system/elevate.ts:25` | throw | bad parameter name ${k} |  |
| `src/main/system/proxy.ts:43` | throw | system proxy helper printed no state: ${out.slice(0, 120)} |  |
| `src/main/system/proxy.ts:77` | throw | On Android every protocol runs through the VPN, for all apps or the apps you pick (Settings → Split tunnelling). A system proxy is not needed. |  |
| `src/main/system/proxy.ts:78` | throw | refusing non-loopback proxy endpoint ${endpoint} |  |
| `src/main/system/proxy.ts:81` | throw | The VPN's SOCKS proxy is not answering on this computer (${live.reason}). Nothing was changed. |  |
| `src/main/system/proxy.ts:88` | throw | Windows did not accept the proxy setting. Nothing else was changed. |  |
| `src/main/system/split-apps.ts:44` | throw | Split mode must be one of ${SPLIT_MODES.join(', ')}. |  |
| `src/main/system/split-apps.ts:47` | throw | Not an IP address or network (like 10.0.0.0/8): ${bad.slice(0, 3).join(', ')} |  |
| `src/main/system/split-apps.ts:48` | throw | At most ${MAX_ROUTES} addresses. |  |
| `src/main/system/split-apps.ts:49` | throw | "Only these addresses" needs at least one address; otherwise everything would use the VPN. |  |
| `src/main/system/split-apps.ts:65` | throw | Split mode must be one of ${SPLIT_MODES.join(', ')}. |  |
| `src/main/system/split-apps.ts:67` | throw | Not an Android package name: ${bad.slice(0, 3).join(', ')} |  |
| `src/main/system/split-apps.ts:69` | throw | At most ${MAX_PACKAGES} apps. |  |
| `src/main/system/split-apps.ts:70` | throw | "Only these apps" needs at least one app; otherwise every app would use the VPN. |  |
| `src/main/wallet/electron-keystore.ts:15` | throw | This computer cannot safely store your wallet key. Sign in to your Windows account and try again. |  |
| `src/main/wallet/electron-keystore.ts:27` | throw | Your stored wallet could not be unlocked on this Windows account. |  |
| `src/main/wallet/vault.ts:30` | throw | Set up a wallet first. |  |
| `src/main/wallet/vault.ts:40` | throw | A wallet is already set up on this computer (${cur}). Back up its recovery phrase, log out, then try again. Nothing was changed. |  |
| `src/preload/index.ts:17` | throw | blocked event ${channel} |  |
| `src/renderer/src/App.tsx:224` | banner | The VPN service is set up for a different network than this app. Connecting is blocked until it is re-installed for Solana devnet. |  |
| `src/renderer/src/components/PollSettings.tsx:16` | toast | ${j.label}: use a whole number of seconds from ${j.min} to ${j.max}. |  |
| `src/renderer/src/components/PollSettings.tsx:42` | toast | Refresh cadences back to defaults. |  |
| `src/renderer/src/lib/use-daemon-settings.ts:31` | toast | VPN service settings applied. |  |
| `src/renderer/src/screens/Cli.tsx:113` | toast | Copied. |  |
| `src/renderer/src/screens/Home.tsx:66` | banner | Internet may be blocked by the kill switch. Restore network releases it. |  |
| `src/renderer/src/screens/KillSwitch.tsx:67` | banner | The VPN service settings can&apos;t be read yet. Install the service first. |  |
| `src/renderer/src/screens/KillSwitchAndroid.tsx:73` | banner | The VPN engine settings can&apos;t be read yet. Open the app once more in a moment. |  |
| `src/renderer/src/screens/NodeTest.tsx:45` | toast | Test run finished. |  |
| `src/renderer/src/screens/NodeTest.tsx:69` | banner | Disconnect first: the VPN service runs one session at a time, so testing waits until you are off the VPN. |  |
| `src/renderer/src/screens/NodeTest.tsx:137` | toast | Run copied as JSON. |  |
| `src/renderer/src/screens/Onboarding.tsx:238` | banner | Your balance could not be read yet (the network is busy). Check again in a moment. |  |
| `src/renderer/src/screens/Settings.tsx:119` | toast | Device spending limit: use a positive tDVPN amount, e.g. 50. |  |
| `src/renderer/src/screens/Settings.tsx:170` | banner | The VPN service settings can&apos;t be read yet. Install the service first. |  |
| `src/renderer/src/screens/Settings.tsx:211` | toast | VPN service settings applied. |  |
| `src/renderer/src/screens/Settings.tsx:231` | toast | App settings restored to defaults. |  |
| `src/renderer/src/screens/SplitTunnel.tsx:146` | banner | Apps you leave out use your normal connection and show your real IP address. |  |
| `src/renderer/src/screens/SplitTunnelAndroid.tsx:144` | banner | Tick at least one app, or choose All apps. |  |
| `src/renderer/src/screens/SplitTunnelAndroid.tsx:145` | banner | Add at least one address, or choose All addresses. |  |
| `src/renderer/src/screens/Wallet.tsx:88` | banner | This device can&apos;t pay nodes yet. Run device setup below. |  |
| `src/renderer/src/screens/Wallet.tsx:105` | toast | The device is already set up with this limit. |  |
