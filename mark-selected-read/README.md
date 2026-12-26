# Mark Selected Read

A Thunderbird mail toolbar button that marks the unread messages in the current list selection as read. It never toggles a read message back to unread. In a collapsed thread Thunderbird may include child messages in the selection.

[English guide and download](https://tokumaru-labs.github.io/mark-selected-read/) · [日本語の使い方](https://tokumaru-labs.github.io/ja/mark-selected-read/) · [Report an issue](https://github.com/tokumaru-labs/tokumaru-labs.github.io/issues) · [MIT license](LICENSE)

## Test and build

Run from this directory with Node.js 22 or later and Python 3.11 or later. No dependency installation or network access is needed.

```sh
node --test test.cjs
python build.py dist
```

The XPI in `dist` contains the files in `extension` and a copy of the MIT license. Source files are included verbatim. The build checks the permission list and verifies the archive against the original files. Use a fresh destination or increment the version if the contents have changed.

## Check in Thunderbird

Install the XPI from the gear menu in Add-ons and Themes. The action is available in the Mail space. Customize its position by right-clicking the toolbar. Select test messages in the list and click Mark as Read. The badge briefly shows a check on success, a dash for an empty selection or an exclamation mark for an error. Disable the add-on in Extensions to remove the button.

## Permissions

Only `messagesRead` and `messagesUpdate` are requested. The script uses the selected message IDs and read flags at click time. It never retrieves message bodies or attachments and does not persist or transmit information. Thunderbird itself may synchronize read flags with the account's mail server.

## Compatibility

Thunderbird desktop 140 and later. Tested with fictional local messages on Windows with Thunderbird 140.17 ESR, 153.9 ESR and 162.0. In an unread view, you may need to refresh the filter to hide messages that have just been marked as read.
