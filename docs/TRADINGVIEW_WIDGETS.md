# TradingView chart workspace and instrument news

The React workspace creates exactly 1, 2, 4 or 6 independent slots based on the selected layout. Slots start empty. Use the Add pair / instrument selector in each panel to choose an FX pair, metal, crypto asset, index or energy instrument. Changing layout preserves existing selections where possible.

## Integration

Import TradingViewWorkspace from src/components/TradingViewWorkspace and import src/components/tradingview-workspace.css once. Render TradingViewWorkspace with initialLayout set to 4, initialTheme set to dark and a newsItems array.

## News feed contract

Pass an array of matching instrument news items with these fields:
- symbol: exact TradingView symbol, e.g. OANDA:EURUSD
- headline: news headline
- publishedAt: ISO 8601 timestamp including timezone or UTC offset
- source: optional publisher
- url: optional article URL
- id: optional stable identifier

The panel displays a pulsing alert and latest matching headline. The dashboard clock and publication time use the browser/device IANA timezone and locale.

A live news provider is not bundled. Connect a licensed news API/server feed and map its instrument tags to the same TradingView symbols before passing newsItems. Do not present mock headlines as live news.

## Data and commercial use

The chart embeds TradingView's hosted widget, not the separately licensed Charting Library. Widget quote availability and real-time/delayed status vary by symbol, exchange, region and provider agreements. The widget is not an API and must not be scraped for AI analysis, alerts, backtesting or execution; those need a separately licensed market-data API. Review TradingView's current widget and commercial-use terms before paid distribution.

Official documentation: https://www.tradingview.com/widget/
