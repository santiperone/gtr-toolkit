# Installing TuneKit on your iPhone with SideStore

TuneKit's native app isn't on the App Store. GitHub Actions builds it on every push to `main`
and publishes it as a [GitHub Release](https://github.com/santiperone/gtr-toolkit/releases).
SideStore installs it and signs it with your **free Apple ID**, so you don't need a paid
developer account.

Free signing lasts **7 days**. SideStore renews it on the phone itself, with no computer
needed after the first setup.

## One-time setup (about 15 minutes, needs your Mac once)

Official guide: <https://docs.sidestore.io/docs/installation/prerequisites>

1. **On the iPhone**: install **LocalDevVPN** from the App Store, open it and tap **Connect**.
   Allow the VPN configuration if asked.
2. **On the Mac**: download **iloader** from <https://iloader.app> and open it.
3. Plug the iPhone into the Mac with a cable. Unlock it, then tap **Trust** and enter your passcode.
4. In iloader: sign in with your Apple ID (it's case-sensitive), select your iPhone, then click
   **Install SideStore (Stable)**.
5. **On the iPhone**:
   1. Go to Settings → General → VPN & Device Management. Under *Developer App*, tap your Apple ID,
      then **Trust**.
   2. Go to Settings → Privacy & Security, scroll down and turn on **Developer Mode**. The phone restarts.
   3. Open LocalDevVPN and tap **Connect**.
   4. Open SideStore and sign in with the same Apple ID.
   5. Open **My Apps** and tap the **7 DAYS** badge next to SideStore to finish setting it up.
      If it asks to revoke or create a certificate, tap **Yes**.

## Install TuneKit

1. In SideStore, open **Sources**, tap **+** and add:

   ```
   https://github.com/santiperone/gtr-toolkit/releases/latest/download/tunekit-source.json
   ```

2. Open **Browse**, choose **TuneKit**, then tap **Free** / **Install**.
   Keep LocalDevVPN connected while it installs.
3. Open TuneKit and allow the microphone. It only asks once.

## Staying installed and updated

- **Refreshing**: when the badge in *My Apps* gets low, connect LocalDevVPN and tap it. You can
  automate this with an iOS Shortcut by following SideStore's docs. If an app expires, it simply
  won't open until you refresh it; your settings are kept.
- **Updates**: every push to `main` that touches the app publishes a new version. SideStore shows
  it under *My Apps* → *Updates*.
- **Limits**: a free Apple ID can have 3 sideloaded apps per phone, and SideStore is one of them.
- **Problems**: <https://docs.sidestore.io/docs/troubleshooting/common-issues>. If you update iOS,
  you may need to redo step 4 with iloader to replace the pairing file.
