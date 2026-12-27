/**
 * SyntaxCore AI — chat UI.
 *
 * Talks to POST /api/v1/ai/conversation with the full message history so the
 * model keeps context across turns. Conversations live in localStorage: there
 * is no server-side chat store yet.
 */
(function () {
    'use strict';

    var root = document.getElementById('aiApp');
    if (!root) {
        return;
    }

    var HEALTH_ENDPOINT = root.dataset.healthEndpoint;
    var CHAT_ENDPOINT = root.dataset.chatEndpoint;
    var STORAGE_KEY = 'syntaxcore.ai.chats.v1';
    var MODEL_KEY = 'syntaxcore.ai.model.v1';
    var MAX_HISTORY = 24;
    var UNTITLED = 'Obrolan baru';
    var SYSTEM_PROMPT = 'Anda adalah asisten AI milik SyntaxCore. Jawab dengan jelas dan ringkas, ' +
        'dalam bahasa yang sama dengan pertanyaan pengguna. Jangan mengarang fakta; ' +
        'jika tidak yakin, katakan bahwa Anda tidak tahu.';

    var el = {
        sidebar: document.getElementById('aiSidebar'),
        chatList: document.getElementById('aiChatList'),
        thread: document.getElementById('aiThread'),
        composer: document.getElementById('aiComposer'),
        input: document.getElementById('aiInput'),
        send: document.getElementById('aiSend'),
        model: document.getElementById('aiModel'),
        badge: document.getElementById('aiModelBadge'),
        status: document.getElementById('aiStatus'),
        statusText: document.getElementById('aiStatusText'),
        heading: document.getElementById('aiHeading'),
        newChat: document.getElementById('aiNewChat'),
        menu: document.getElementById('aiMenu'),
        scrim: document.getElementById('aiScrim')
    };

    var state = { chats: [], activeId: null };
    var busy = false;

    function uid() {
        return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    /* ------------------------------------------------------------------ */
    /* storage                                                             */
    /* ------------------------------------------------------------------ */

    function load() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                var parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.chats)) {
                    state.chats = parsed.chats.filter(function (chat) {
                        return chat && chat.id && Array.isArray(chat.messages);
                    });
                    state.activeId = parsed.activeId || null;
                }
            }
        } catch (e) {
            /* storage unavailable (private mode) — run in memory */
        }

        if (!state.chats.length) {
            createChat(false);
        } else if (!activeChat()) {
            state.activeId = state.chats[0].id;
        }
    }

    function save() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
            /* ignore quota / private mode */
        }
    }

    function activeChat() {
        for (var i = 0; i < state.chats.length; i++) {
            if (state.chats[i].id === state.activeId) {
                return state.chats[i];
            }
        }
        return null;
    }

    function createChat(shouldRender) {
        var chat = { id: uid(), title: UNTITLED, messages: [], updatedAt: Date.now() };
        state.chats.unshift(chat);
        state.activeId = chat.id;

        if (shouldRender !== false) {
            save();
            render();
            el.input.focus();
        }

        return chat;
    }

    function removeChat(id) {
        state.chats = state.chats.filter(function (chat) { return chat.id !== id; });

        if (!state.chats.length) {
            createChat(false);
        } else if (state.activeId === id) {
            state.activeId = state.chats[0].id;
        }

        save();
        render();
    }

    /* ------------------------------------------------------------------ */
    /* rendering                                                           */
    /* ------------------------------------------------------------------ */

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, function (char) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
        });
    }

    /**
     * Very small markdown subset: fenced code, inline code, bold, bullet lists
     * and paragraphs. Input is escaped first, so no raw HTML is ever rendered.
     */
    function renderMarkdown(text) {
        var escaped = escapeHtml(text);
        var blocks = [];

        var withPlaceholders = escaped.replace(/```[a-zA-Z0-9_-]*\n([\s\S]*?)```/g, function (match, code) {
            blocks.push(code.replace(/\n$/, ''));
            return '\u0000B' + (blocks.length - 1) + '\u0000';
        });

        withPlaceholders = withPlaceholders
            .replace(/`([^`\n]+)`/g, '<code>$1</code>')
            .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');

        var lines = withPlaceholders.split('\n');
        var html = '';
        var inList = false;

        for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();

            if (/^[-*•]\s+/.test(line)) {
                if (!inList) {
                    html += '<ul>';
                    inList = true;
                }
                html += '<li>' + line.replace(/^[-*•]\s+/, '') + '</li>';
                continue;
            }

            if (inList) {
                html += '</ul>';
                inList = false;
            }

            if (line === '') {
                continue;
            }

            html += '<p>' + line + '</p>';
        }

        if (inList) {
            html += '</ul>';
        }

        return html.replace(/\u0000B(\d+)\u0000/g, function (match, index) {
            return '<pre><code>' + blocks[Number(index)] + '</code></pre>';
        });
    }

    function renderList() {
        el.chatList.innerHTML = '';

        state.chats.forEach(function (chat) {
            var item = document.createElement('div');
            item.className = 'ai-chat-item' + (chat.id === state.activeId ? ' is-active' : '');

            var open = document.createElement('button');
            open.type = 'button';
            open.className = 'ai-chat-open';
            open.dataset.open = chat.id;
            open.textContent = chat.title || UNTITLED;
            open.title = chat.title || UNTITLED;

            var del = document.createElement('button');
            del.type = 'button';
            del.className = 'ai-chat-del';
            del.dataset.del = chat.id;
            del.setAttribute('aria-label', 'Hapus obrolan');
            del.textContent = '×';

            item.appendChild(open);
            item.appendChild(del);
            el.chatList.appendChild(item);
        });
    }

    function messageNode(message) {
        var isUser = message.role === 'user';
        var isError = message.role === 'error';

        var row = document.createElement('div');
        row.className = 'ai-msg' + (isUser ? ' is-user' : '') + (isError ? ' is-error' : '');

        var avatar = document.createElement('div');
        avatar.className = 'ai-avatar';
        avatar.textContent = isUser ? 'A' : (isError ? '!' : 'AI');

        var body = document.createElement('div');
        body.className = 'ai-body';

        var content = document.createElement('div');
        content.className = 'ai-content';
        content.innerHTML = renderMarkdown(message.content);

        body.appendChild(content);

        if (!isUser && !isError) {
            var meta = document.createElement('div');
            meta.className = 'ai-msg-meta';

            if (message.model) {
                var model = document.createElement('span');
                model.textContent = message.model;
                meta.appendChild(model);
            }

            var copy = document.createElement('button');
            copy.type = 'button';
            copy.className = 'ai-copy';
            copy.dataset.copy = message.content;
            copy.textContent = 'Salin';
            meta.appendChild(copy);

            body.appendChild(meta);
        }

        if (isError) {
            var retry = document.createElement('button');
            retry.type = 'button';
            retry.className = 'ai-retry';
            retry.dataset.retry = '1';
            retry.textContent = 'Coba lagi';
            body.appendChild(retry);
        }

        row.appendChild(avatar);
        row.appendChild(body);

        return row;
    }

    function renderThread() {
        var chat = activeChat();
        var messages = chat ? chat.messages : [];

        el.thread.innerHTML = '';

        if (!messages.length && !busy) {
            renderEmptyState();
            return;
        }

        var inner = document.createElement('div');
        inner.className = 'ai-thread-inner';

        messages.forEach(function (message) {
            inner.appendChild(messageNode(message));
        });

        if (busy) {
            var typingRow = document.createElement('div');
            typingRow.className = 'ai-msg';
            typingRow.innerHTML = '<div class="ai-avatar">AI</div>' +
                '<div class="ai-body"><div class="ai-typing"><span></span><span></span><span></span></div></div>';
            inner.appendChild(typingRow);
        }

        el.thread.appendChild(inner);
    }

    function renderEmptyState() {
        var suggestions = [
            'Ringkas berita terbaru sekolah',
            'Buat draf pengumuman PPDB',
            'Tulis caption media sosial',
            'Jelaskan fotosintesis secara sederhana'
        ];

        var html = '<div class="ai-empty">' +
            '<div class="ai-empty-mark">AI</div>' +
            '<h2>Halo, ada yang bisa saya bantu?</h2>' +
            '<p>Riwayat obrolan tersimpan di browser ini saja.</p>' +
            '<div class="ai-suggestions">';

        suggestions.forEach(function (text) {
            html += '<button type="button" class="ai-chip" data-suggest="' + escapeHtml(text) + '">' +
                escapeHtml(text) + '</button>';
        });

        html += '</div></div>';
        el.thread.innerHTML = html;
    }

    function render() {
        var chat = activeChat();

        renderList();
        renderThread();

        el.heading.textContent = chat && chat.title ? chat.title : UNTITLED;
        el.badge.textContent = el.model.value || 'auto';
        el.send.disabled = busy;
    }

    function scrollToEnd() {
        el.thread.scrollTop = el.thread.scrollHeight;
    }

    /* ------------------------------------------------------------------ */
    /* requests                                                            */
    /* ------------------------------------------------------------------ */

    function requestReply(chat) {
        if (busy || !chat) {
            return;
        }

        busy = true;
        render();
        scrollToEnd();

        var history = chat.messages
            .filter(function (message) {
                return message.role === 'user' || message.role === 'assistant';
            })
            .slice(-MAX_HISTORY)
            .map(function (message) {
                return { role: message.role, content: message.content };
            });

        fetch(CHAT_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
                messages: history,
                system: SYSTEM_PROMPT,
                model: el.model.value || 'auto'
            })
        })
            .then(function (response) {
                return response.json().catch(function () { return null; }).then(function (payload) {
                    if (!response.ok || !payload || payload.status !== 'success') {
                        throw new Error((payload && payload.message) || ('Server menolak permintaan (HTTP ' + response.status + ').'));
                    }
                    return payload.data || {};
                });
            })
            .then(function (data) {
                chat.messages.push({
                    role: 'assistant',
                    content: String(data.content || ''),
                    model: data.model || null
                });
            })
            .catch(function (error) {
                chat.messages.push({
                    role: 'error',
                    content: (error && error.message) ? error.message : 'Gagal menghubungi server.'
                });
            })
            .then(function () {
                busy = false;
                chat.updatedAt = Date.now();
                save();
                render();
                scrollToEnd();
            });
    }

    function send() {
        var text = el.input.value.trim();
        if (text === '' || busy) {
            return;
        }

        var chat = activeChat() || createChat(false);

        chat.messages.push({ role: 'user', content: text });

        if (!chat.title || chat.title === UNTITLED) {
            chat.title = text.length > 42 ? text.slice(0, 42) + '…' : text;
            chat.title = chat.title.replace(/\s+/g, ' ');
        }

        el.input.value = '';
        autoGrow();
        save();
        render();
        scrollToEnd();
        requestReply(chat);
    }

    function retry() {
        var chat = activeChat();
        if (!chat || busy) {
            return;
        }

        chat.messages = chat.messages.filter(function (message) {
            return message.role !== 'error';
        });

        save();
        render();
        requestReply(chat);
    }

    /* ------------------------------------------------------------------ */
    /* model picker + health                                               */
    /* ------------------------------------------------------------------ */

    function setStatus(online, text) {
        el.status.classList.toggle('is-offline', !online);
        el.statusText.textContent = text;
    }

    function loadModels() {
        setStatus(false, 'Menghubungkan…');

        fetch(HEALTH_ENDPOINT, { headers: { 'Accept': 'application/json' } })
            .then(function (response) {
                return response.json();
            })
            .then(function (payload) {
                var data = (payload && payload.data) || {};
                var models = Array.isArray(data.models) ? data.models : [];

                if (payload.status !== 'success' || !models.length) {
                    throw new Error('no models');
                }

                el.model.innerHTML = '';
                models.forEach(function (id) {
                    var option = document.createElement('option');
                    option.value = id;
                    option.textContent = id;
                    el.model.appendChild(option);
                });

                var saved = null;
                try {
                    saved = localStorage.getItem(MODEL_KEY);
                } catch (e) { /* ignore */ }

                if (saved && models.indexOf(saved) !== -1) {
                    el.model.value = saved;
                }

                el.badge.textContent = el.model.value;
                setStatus(true, data.available_models + ' model tersedia');
            })
            .catch(function () {
                setStatus(false, 'Router tidak terjangkau');
            });
    }

    /* ------------------------------------------------------------------ */
    /* interaction                                                         */
    /* ------------------------------------------------------------------ */

    function autoGrow() {
        el.input.style.height = 'auto';
        el.input.style.height = Math.min(el.input.scrollHeight, 200) + 'px';
    }

    function closeSidebar() {
        el.sidebar.classList.remove('is-open');
        el.scrim.hidden = true;
    }

    function openSidebar() {
        el.sidebar.classList.add('is-open');
        el.scrim.hidden = false;
    }

    el.composer.addEventListener('submit', function (event) {
        event.preventDefault();
        send();
    });

    el.input.addEventListener('input', autoGrow);

    el.input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
            event.preventDefault();
            send();
        }
    });

    el.newChat.addEventListener('click', function () {
        createChat(true);
        closeSidebar();
    });

    el.menu.addEventListener('click', openSidebar);
    el.scrim.addEventListener('click', closeSidebar);

    el.model.addEventListener('change', function () {
        try {
            localStorage.setItem(MODEL_KEY, el.model.value);
        } catch (e) { /* ignore */ }
        el.badge.textContent = el.model.value;
    });

    el.chatList.addEventListener('click', function (event) {
        var open = event.target.closest('[data-open]');
        if (open) {
            state.activeId = open.dataset.open;
            save();
            render();
            scrollToEnd();
            closeSidebar();
            return;
        }

        var del = event.target.closest('[data-del]');
        if (del) {
            var target = state.chats.filter(function (chat) { return chat.id === del.dataset.del; })[0];
            var label = target && target.title ? ' "' + target.title + '"' : '';
            if (window.confirm('Hapus obrolan' + label + '?')) {
                removeChat(del.dataset.del);
            }
        }
    });

    el.thread.addEventListener('click', function (event) {
        var suggest = event.target.closest('[data-suggest]');
        if (suggest) {
            el.input.value = suggest.dataset.suggest;
            autoGrow();
            send();
            return;
        }

        var copy = event.target.closest('[data-copy]');
        if (copy) {
            var text = copy.dataset.copy;
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(function () {
                    copy.textContent = 'Tersalin';
                    setTimeout(function () { copy.textContent = 'Salin'; }, 1500);
                });
            }
        }

        if (event.target.closest('[data-retry]')) {
            retry();
        }
    });

    /* ------------------------------------------------------------------ */
    /* boot                                                                */
    /* ------------------------------------------------------------------ */

    load();
    render();
    loadModels();
    el.input.focus();
})();
