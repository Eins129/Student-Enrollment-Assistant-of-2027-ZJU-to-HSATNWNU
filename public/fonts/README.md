# 页面字体

| 字体文件 | 用途与字重 | Google Fonts 原始文件 | 许可 |
| --- | --- | --- | --- |
| `serif-sc.woff2` | 标题和问题，700 | [Noto Serif SC 2.003](https://github.com/google/fonts/tree/main/ofl/notoserifsc) | [SIL OFL 1.1](OFL-serif.txt) |
| `sans-sc.woff2` | 正文和控件，400–600 可变 | [Noto Sans SC 2.004](https://github.com/google/fonts/tree/main/ofl/notosanssc) | [SIL OFL 1.1](OFL-sans.txt) |

用 fontTools 4.69.1 从两套简体中文可变字体中提取本站标题、页面文案、问答及招生资料所用字符，另保留常见标点、拉丁字母、数字和部分校园景物用字。限制字重，去除竖排与字体微调数据，转为 WOFF2。浏览器从本站加载字体。遇到子集以外的字符（例如用户输入、AI 回答中的生僻字），浏览器按 CSS 指定的后备字体显示。

两份字体子集保留上游版权信息，并在字体元数据中附上对应的 OFL 全文。分发时请保留同目录的两份许可文件。字库许可仅针对字体本身。

## 原始文件 SHA-256

- `NotoSerifSC[wght].ttf`　`050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9`
- `NotoSansSC[wght].ttf`　`a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da`
