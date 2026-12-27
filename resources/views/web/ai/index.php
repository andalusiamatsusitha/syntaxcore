<?php
/** @var string $appName */
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SyntaxCore AI</title>
    <meta name="robots" content="noindex, nofollow">
    <link rel="icon" type="image/x-icon" href="/favicon.ico">
    <link rel="stylesheet" href="/assets/css/ai-chat.css">
</head>
<body>
<div class="ai-app" id="aiApp"
     data-health-endpoint="/api/v1/ai/health"
     data-chat-endpoint="/api/v1/ai/conversation">

    <aside class="ai-sidebar" id="aiSidebar">
        <div class="ai-sidebar-head">
            <span class="ai-brand"><span class="ai-brand-mark">AI</span> <?= htmlspecialchars($appName) ?></span>
            <button type="button" class="ai-new" id="aiNewChat">
                <span aria-hidden="true">+</span> Obrolan baru
            </button>
        </div>

        <nav class="ai-chat-list" id="aiChatList" aria-label="Riwayat obrolan"></nav>

        <div class="ai-sidebar-foot">
            <label class="ai-field-label" for="aiModel">Model</label>
            <select id="aiModel" class="ai-model-select">
                <option value="auto">auto</option>
            </select>
            <div class="ai-status" id="aiStatus">
                <span class="ai-dot" aria-hidden="true"></span>
                <span id="aiStatusText">Menghubungkan…</span>
            </div>
        </div>
    </aside>

    <div class="ai-scrim" id="aiScrim" hidden></div>

    <main class="ai-main">
        <header class="ai-topbar">
            <button type="button" class="ai-icon-btn" id="aiMenu" aria-label="Buka riwayat obrolan">☰</button>
            <h1 class="ai-heading" id="aiHeading">Obrolan baru</h1>
            <span class="ai-badge" id="aiModelBadge">auto</span>
        </header>

        <div class="ai-thread" id="aiThread" role="log" aria-live="polite"></div>

        <div class="ai-composer-wrap">
            <form class="ai-composer" id="aiComposer" autocomplete="off">
                <textarea id="aiInput" rows="1" placeholder="Tanyakan apa saja…" aria-label="Pesan"></textarea>
                <button type="submit" class="ai-send" id="aiSend" aria-label="Kirim pesan">↑</button>
            </form>
            <p class="ai-hint">Enter untuk kirim · Shift + Enter untuk baris baru · Jawaban AI bisa salah, periksa kembali.</p>
        </div>
    </main>
</div>

<script src="/assets/js/ai-chat.js"></script>
</body>
</html>
