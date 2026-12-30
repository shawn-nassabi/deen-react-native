import React, { useState, useRef, useCallback } from "react";
import { useWindowDimensions } from "react-native";
import { WebView, WebViewMessageEvent } from "react-native-webview";
import showdown from "showdown";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { useLanguagePreference } from "@/hooks/use-language-preference";

interface ChatMessageWebViewProps {
  markdown: string;
  onSelectionChange?: (selection: { text: string; context: string }) => void;
}

const MIN_HEIGHT = 20;

export default function ChatMessageWebView({
  markdown,
  onSelectionChange,
}: ChatMessageWebViewProps) {
  const t = useDeenTheme();
  // Scale the reply with the system text size setting.
  const { fontScale } = useWindowDimensions();
  const textScale = Math.round(Math.min(Math.max(fontScale, 0.85), 2.5) * 100);
  // New replies come back in the app language. Older ones may not, so lists and
  // tables take their direction from their own text in markArabic below.
  const { isRTL } = useLanguagePreference();
  const dir = isRTL ? "rtl" : "ltr";
  const webViewRef = useRef<WebView>(null);
  const [webViewHeight, setWebViewHeight] = useState(MIN_HEIGHT);

  const converter = new showdown.Converter({
    tables: true,            // REQUIRED — enables GFM pipe-tables (the user-facing fix)
    simpleLineBreaks: true,  // single \n → <br>, matches how the backend formats prose
    strikethrough: true,     // GFM ~~text~~
    tasklists: true,         // GFM - [ ] / - [x]
    openLinksInNewWindow: true, // safer: links open in a new context
  });
  const htmlContent = converter.makeHtml(markdown);

  const html = `
    <!DOCTYPE html>
    <html dir="${dir}">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <style>
          * { box-sizing: border-box; }
          html, body { margin: 0; padding: 0; background: transparent; }
          html { -webkit-text-size-adjust: ${textScale}%; text-size-adjust: ${textScale}%; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", Roboto, Helvetica, Arial, sans-serif;
            color: ${t.text};
            font-size: 16px;
            line-height: 26px;
            letter-spacing: -0.2px;
            -webkit-font-smoothing: antialiased;
            word-wrap: break-word;
            direction: ${dir};
            text-align: start;
          }
          body > *:first-child { margin-top: 0; }
          body > *:last-child { margin-bottom: 0; }
          p { margin: 0 0 14px; }
          h1, h2, h3, h4, h5, h6 { color: ${t.text}; font-weight: 600; letter-spacing: -0.3px; margin: 22px 0 8px; }
          h1 { font-size: 21px; line-height: 27px; }
          h2 { font-size: 19px; line-height: 25px; }
          h3 { font-size: 17px; line-height: 23px; }
          h4, h5, h6 { font-size: 16px; line-height: 22px; }
          strong { font-weight: 600; color: ${t.text}; }
          em { font-style: italic; }
          a { color: ${t.accent}; text-decoration: none; border-bottom: 1px solid ${t.accent}55; }
          ul, ol { margin: 0 0 14px; padding-inline-start: 22px; padding-inline-end: 0; }
          li { margin: 6px 0; padding-inline-start: 2px; }
          li::marker { color: ${t.textMuted}; }
          code {
            background: ${t.surfaceRaised};
            color: ${t.accent};
            padding: 1px 5px;
            border-radius: 5px;
            font-family: ui-monospace, Menlo, monospace;
            font-size: 14px;
          }
          pre {
            background: ${t.surfaceRaised};
            border: 1px solid ${t.border};
            border-radius: 12px;
            padding: 12px 14px;
            overflow-x: auto;
            margin: 0 0 14px;
          }
          pre code { background: none; padding: 0; color: ${t.text}; }
          /* Quoted verses and hadith: a quiet emerald rule and wash, no italics */
          blockquote {
            margin: 4px 0 16px;
            padding: 10px 14px;
            border-inline-start: 2px solid ${t.accent};
            border-start-end-radius: 10px;
            border-end-end-radius: 10px;
            background: ${t.accentSoft};
            color: ${t.text};
          }
          blockquote p:last-child { margin-bottom: 0; }
          hr { border: none; height: 1px; background: ${t.border}; margin: 22px 0; }
          table {
            display: block;
            width: 100%;
            border-collapse: collapse;
            overflow-x: auto;
            margin: 4px 0 16px;
            font-size: 14px;
            line-height: 20px;
          }
          th, td {
            border-bottom: 1px solid ${t.border};
            padding-block: 8px;
            padding-inline: 0 10px;
            text-align: start;
            vertical-align: top;
          }
          th { font-weight: 600; color: ${t.textSecondary}; }
          /* Arabic: right-to-left, a naskh face and a little more size and air */
          .ar {
            direction: rtl;
            text-align: right;
            font-family: "Geeza Pro", "Noto Naskh Arabic", "Al Nile", serif;
            font-size: 20px;
            line-height: 36px;
            letter-spacing: 0;
          }
          blockquote.ar { border-left: none; border-right: 2px solid ${t.accent}; border-radius: 10px 0 0 10px; }
          ul.ar, ol.ar { padding-left: 0; padding-right: 22px; }
          ::selection { background-color: ${t.accent}40; }
        </style>
      </head>
      <body>
        ${htmlContent}
        <script>
          (function() {
            function computeContext(range, contextRadius) {
              if (!range) return "";
              var baseText = document.body.innerText || "";
              var sel = range.toString().trim();
              if (!sel) return "";

              var idx = baseText.indexOf(sel);
              if (idx !== -1) {
                var selectionCenter = idx + Math.floor(sel.length / 2);
                var halfContext = Math.floor(contextRadius / 2);
                var start = selectionCenter - halfContext;
                var end = selectionCenter + halfContext;

                if (start < 0) { end += -start; start = 0; }
                if (end > baseText.length) { start -= end - baseText.length; end = baseText.length; }
                if (start < 0) start = 0;

                return baseText.slice(start, end).trim();
              }
              return sel.slice(0, contextRadius);
            }

            // Mark mostly-Arabic blocks so they render right-to-left in a naskh
            // face; mixed lines keep their natural direction via dir="auto".
            function markArabic() {
              var blocks = document.querySelectorAll("p, li, blockquote, h1, h2, h3, h4, td, th");
              for (var i = 0; i < blocks.length; i++) {
                var el = blocks[i];
                var text = el.textContent || "";
                var letters = text.replace(/[\\s\\d\\p{P}]/gu, "");
                if (!letters.length) continue;
                var arabic = (letters.match(/[\\u0600-\\u06FF\\u0750-\\u077F\\uFB50-\\uFDFF\\uFE70-\\uFEFF]/g) || []).length;
                if (arabic / letters.length > 0.6) {
                  el.classList.add("ar");
                  el.setAttribute("dir", "rtl");
                } else {
                  el.setAttribute("dir", "auto");
                }
              }
              var lists = document.querySelectorAll("ul, ol");
              for (var j = 0; j < lists.length; j++) {
                var items = lists[j].children;
                var allAr = items.length > 0;
                for (var k = 0; k < items.length; k++) {
                  if (!items[k].classList.contains("ar")) { allAr = false; break; }
                }
                if (allAr) { lists[j].classList.add("ar"); lists[j].setAttribute("dir", "rtl"); }
                else { matchDirection(lists[j], items); }
              }
              var tables = document.querySelectorAll("table");
              for (var m = 0; m < tables.length; m++) {
                matchDirection(tables[m], tables[m].querySelectorAll("th, td"));
              }
            }

            // A container must run the same way as its items: otherwise its indent
            // is on the wrong side, and the bullets and line ends get cut off.
            function matchDirection(container, items) {
              var rtl = 0;
              for (var i = 0; i < items.length; i++) {
                if (getComputedStyle(items[i]).direction === "rtl") rtl++;
              }
              container.setAttribute("dir", rtl * 2 > items.length ? "rtl" : "ltr");
            }
            markArabic();

            function sendHeight() {
              var h = document.body.scrollHeight;
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: "height", height: h }));
            }

            window.addEventListener("load", sendHeight);
            new MutationObserver(sendHeight).observe(document.body, { childList: true, subtree: true });
            setTimeout(sendHeight, 100);

            document.addEventListener("selectionchange", function() {
              var selection = window.getSelection();
              var text = selection.toString().trim();
              var context = "";

              if (text && selection.rangeCount > 0) {
                context = computeContext(selection.getRangeAt(0), 2000);
              }

              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: "selection",
                text: text,
                context: context
              }));
            });
          })();
        </script>
      </body>
    </html>
  `;

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const data = JSON.parse(event.nativeEvent.data);
        if (data.type === "height" && typeof data.height === "number") {
          setWebViewHeight(Math.max(MIN_HEIGHT, data.height));
        } else if (data.type === "selection") {
          onSelectionChange?.({ text: data.text, context: data.context });
        }
      } catch {
        // Ignore parse errors
      }
    },
    [onSelectionChange]
  );

  return (
    <WebView
      ref={webViewRef}
      originWhitelist={["*"]}
      source={{ html }}
      onMessage={onMessage}
      style={{ height: webViewHeight, backgroundColor: "transparent" }}
      scrollEnabled={false}
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      textZoom={textScale}
    />
  );
}
