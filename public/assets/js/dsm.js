/**
 * SyntaxCore DSM Synology UI
 *
 * Layered on top of WindowCore (window/core.js):
 * - Desktop icon grid built from the user's authorised menu tree
 * - Folder windows for menu groups (e.g. "Manajemen CMS")
 * - DSM Start Menu (all apps + pinned + search)
 * - Taskbar clock sync + placeholder handling
 * - Footer logout button binding and wallpaper colour fix
 *
 * The shell markup itself lives in resources/views/admin/dashboard/index.php
 * and WindowCore::mount() detects it via #wd-workspace so it is not overwritten.
 */
(function () {
    'use strict';

    var root = document.getElementById('wd-content');
    if (!root) {
        return;
    }

    var el = {
        startBtn: document.getElementById('dsm-start-btn'),
        startTray: document.getElementById('dsm-start-tray'),
        startMenu: document.getElementById('dsm-start-menu'),
        startSearch: document.getElementById('dsm-start-search'),
        startPinned: document.getElementById('dsm-start-pinned'),
        startApps: document.getElementById('dsm-start-apps'),
        desktopGrid: document.getElementById('dsm-desktop-icons'),
        taskbar: document.getElementById('wd-taskbar'),
        taskbarCenter: document.getElementById('wd-active-content'),
        taskbarClock: document.getElementById('wd-taskbar-clock'),
        logoutFooter: document.getElementById('wd-header-logout-footer'),
        footerCtxMenu: document.getElementById('wd-footer-context-menu'),
        showDesktopBtn: document.getElementById('wd-show-desktop-btn')
    };

    var isStartOpen = false;

    function escapeHtml(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function flattenLeaves(items, out) {
        out = out || [];
        (items || []).forEach(function (item) {
            if (!item) return;
            var children = Array.isArray(item.children) ? item.children : [];
            if (children.length > 0) {
                flattenLeaves(children, out);
            } else {
                out.push(item);
            }
        });
        return out;
    }

    function getMenus() {
        return (window.adminApp && window.adminApp.options && Array.isArray(window.adminApp.options.menus))
            ? window.adminApp.options.menus
            : [];
    }

    function launch(item) {
        if (!window.adminApp) {
            if (item && item.route) {
                window.location.href = item.route;
            }
            return;
        }
        window.adminApp.onMenuItemClick(item);
    }

    /* ------------------------------------------------------------------ */
    /* Desktop icon grid                                                    */
    /* ------------------------------------------------------------------ */

    function desktopIconHtml(item, isFolder) {
        var title = item.title || 'Aplikasi';
        var icon = item.icon || (isFolder ? 'fa-solid fa-folder' : 'fa-solid fa-window-maximize');
        var action = item.action || '';
        var route = item.route || '';
        var data = '';
        if (isFolder) {
            data = ' data-folder="' + escapeHtml(item.id) + '"';
        } else {
            data = ' data-action="' + escapeHtml(action) + '" data-route="' + escapeHtml(route) + '"';
        }
        return '<div class="dsm-icon" role="button" tabindex="0"' + data + ' title="' + escapeHtml(title) + '">' +
            '<span class="dsm-icon-tile"><i class="' + escapeHtml(icon) + '"></i></span>' +
            '<span>' + escapeHtml(title) + '</span>' +
            '</div>';
    }

    function renderDesktop() {
        if (!el.desktopGrid) {
            return;
        }
        var menus = getMenus();
        if (menus.length === 0) {
            el.desktopGrid.innerHTML = '';
            return;
        }
        el.desktopGrid.innerHTML = menus.map(function (item) {
            var isFolder = Array.isArray(item.children) && item.children.length > 0;
            return desktopIconHtml(item, isFolder);
        }).join('');
    }

    function openFolderWindow(folder) {
        if (!window.adminApp || !folder) {
            return;
        }
        var winId = 'wd-win-folder-' + folder.id;
        var existing = document.getElementById(winId);
        if (existing) {
            window.adminApp.restoreAndFocusWindow(winId);
            return;
        }

        var winEl = window.adminApp.openWindow({
            id: 'folder-' + folder.id,
            title: folder.title || 'Folder',
            icon: folder.icon || 'fa-solid fa-folder',
            action: 'folder:' + folder.id
        });
        if (!winEl) {
            return;
        }

        var body = winEl.querySelector('.wd-window-body');
        if (!body) {
            return;
        }

        var children = Array.isArray(folder.children) ? folder.children : [];
        winEl.style.minWidth = '260px';
        winEl.style.minHeight = '120px';

        body.className = 'wd-window-body p-2';
        body.innerHTML = '<div class="dsm-folder-list">' + children.map(function (child) {
            var icon = child.icon || 'fa-solid fa-window-maximize';
            var badge = child.badge ? '<span class="dsm-start-badge">' + escapeHtml(child.badge) + '</span>' : '';
            return '<button type="button" class="dsm-start-item dsm-folder-item" data-index="' + escapeHtml(child.id) + '">' +
                '<i class="' + escapeHtml(icon) + '"></i><span>' + escapeHtml(child.title || '') + '</span>' + badge + '</button>';
        }).join('') + '</div>';

        if (typeof window.adminApp.fitWindowToContent === 'function') {
            requestAnimationFrame(function () {
                window.adminApp.fitWindowToContent(winEl, { immediate: true });
            });
        }

        body.querySelectorAll('.dsm-folder-item').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-index');
                var child = children.find(function (c) { return String(c.id) === String(id); });
                if (child) {
                    launch(child);
                }
            });
        });
    }

    if (el.desktopGrid) {
        el.desktopGrid.addEventListener('click', function (e) {
            var iconEl = e.target.closest('.dsm-icon');
            if (!iconEl) {
                return;
            }
            handleIconActivate(iconEl);
        });
        el.desktopGrid.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' && e.key !== ' ') {
                return;
            }
            var iconEl = e.target.closest('.dsm-icon');
            if (!iconEl) {
                return;
            }
            e.preventDefault();
            handleIconActivate(iconEl);
        });
    }

    function handleIconActivate(iconEl) {
        var folderId = iconEl.getAttribute('data-folder');
        if (folderId) {
            var folder = findMenuById(getMenus(), folderId);
            openFolderWindow(folder);
            return;
        }
        var action = iconEl.getAttribute('data-action') || '';
        var route = iconEl.getAttribute('data-route') || '';
        launch({ action: action, route: route, title: iconEl.getAttribute('title') || 'Aplikasi' });
    }

    function findMenuById(items, id) {
        for (var i = 0; i < (items || []).length; i++) {
            var item = items[i];
            if (String(item.id) === String(id)) {
                return item;
            }
            if (Array.isArray(item.children) && item.children.length > 0) {
                var found = findMenuById(item.children, id);
                if (found) return found;
            }
        }
        return null;
    }

    /* ------------------------------------------------------------------ */
    /* Start Menu                                                           */
    /* ------------------------------------------------------------------ */

    function startItemHtml(item) {
        item = item || {};
        var action = item.action || '';
        var route = item.route || '';
        var title = item.title || 'Aplikasi';
        var icon = item.icon || 'fa-solid fa-window-maximize';
        var html = '<button type="button" class="dsm-start-item" data-action="' + escapeHtml(action) +
            '" data-route="' + escapeHtml(route) + '" data-title="' + escapeHtml(title) + '">';
        html += '<i class="' + escapeHtml(icon) + '"></i><span>' + escapeHtml(title) + '</span>';
        if (item.badge) {
            html += '<span class="dsm-start-badge">' + escapeHtml(item.badge) + '</span>';
        }
        return html + '</button>';
    }

    function renderStartPinned() {
        if (!el.startPinned) {
            return;
        }
        var leaves = flattenLeaves(getMenus());
        var preferred = ['open_profile', 'open_users', 'open_roles', 'open_reports', 'open_wallpaper', 'open_database', 'open_settings'];
        var pinned = [];
        preferred.forEach(function (action) {
            var match = leaves.find(function (item) { return item.action === action; });
            if (match) {
                pinned.push(match);
            }
        });
        if (pinned.length === 0) {
            el.startPinned.innerHTML = '<div class="p-2 text-muted small">Belum ada aplikasi.</div>';
            return;
        }
        el.startPinned.innerHTML = pinned.map(startItemHtml).join('');
    }

    function renderStartApps() {
        if (!el.startApps) {
            return;
        }
        var leaves = flattenLeaves(getMenus());
        if (leaves.length === 0) {
            el.startApps.innerHTML = '<div class="p-2 text-muted small text-center">Tidak ada aplikasi untuk role ini.</div>';
            return;
        }
        el.startApps.innerHTML = leaves.map(startItemHtml).join('');
    }

    function openStartMenu() {
        if (!el.startMenu) {
            return;
        }
        isStartOpen = true;
        el.startMenu.classList.remove('d-none');
        if (el.startSearch) {
            el.startSearch.value = '';
            applyStartFilter('');
            setTimeout(function () { el.startSearch.focus(); }, 20);
        }
    }

    function closeStartMenu() {
        if (!el.startMenu) {
            return;
        }
        isStartOpen = false;
        el.startMenu.classList.add('d-none');
    }

    function toggleStartMenu() {
        if (isStartOpen) {
            closeStartMenu();
        } else {
            openStartMenu();
        }
    }

    function applyStartFilter(query) {
        if (!el.startMenu) {
            return;
        }
        var q = (query || '').trim().toLowerCase();
        el.startMenu.querySelectorAll('.dsm-start-item').forEach(function (item) {
            var text = (item.getAttribute('data-title') || item.textContent || '').toLowerCase();
            item.classList.toggle('d-none', q !== '' && text.indexOf(q) === -1);
        });
    }

    if (el.startBtn) {
        el.startBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            toggleStartMenu();
        });
    }
    if (el.startTray) {
        el.startTray.addEventListener('click', function (e) {
            e.stopPropagation();
            toggleStartMenu();
        });
    }
    document.addEventListener('click', function (e) {
        if (!isStartOpen) {
            return;
        }
        if (el.startMenu && el.startMenu.contains(e.target)) {
            return;
        }
        if (el.startTray && el.startTray.contains(e.target)) {
            return;
        }
        if (el.startBtn && el.startBtn.contains(e.target)) {
            return;
        }
        closeStartMenu();
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && isStartOpen) {
            closeStartMenu();
        }
    });
    if (el.startMenu) {
        el.startMenu.addEventListener('click', function (e) {
            var item = e.target.closest('.dsm-start-item');
            if (!item) {
                return;
            }
            var action = item.getAttribute('data-action') || '';
            var route = item.getAttribute('data-route') || '';
            var title = item.getAttribute('data-title') || '';
            closeStartMenu();
            if (action === 'logout') {
                if (window.adminApp) {
                    window.adminApp.handleLogout();
                }
                return;
            }
            if (action === 'toggle_footer_style') {
                if (window.adminApp && typeof window.adminApp.toggleFooterStyle === 'function') {
                    var nextStyle = window.adminApp.toggleFooterStyle();
                    if (typeof window.adminApp.showToast === 'function') {
                        window.adminApp.showToast('Tata Letak Taskbar', 'Mode footer diubah ke ' + (nextStyle === 'windows' ? 'Windows 11' : 'DSM') + '.', 'info');
                    }
                }
                return;
            }
            launch({ action: action, route: route, title: title });
        });
    }
    if (el.startSearch) {
        el.startSearch.addEventListener('input', function () {
            applyStartFilter(el.startSearch.value);
        });
        el.startSearch.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter') {
                return;
            }
            var visible = el.startMenu ? el.startMenu.querySelectorAll('.dsm-start-item:not(.d-none)') : [];
            if (visible.length > 0) {
                visible[0].click();
            }
        });
    }

    /* ------------------------------------------------------------------ */
    /* Taskbar placeholder + clock sync                                     */
    /* ------------------------------------------------------------------ */

    function updateTaskbarPlaceholder() {
        if (!el.taskbarCenter) {
            return;
        }
        var hasItems = !!el.taskbarCenter.querySelector('.wd-taskbar-item');
        var placeholder = el.taskbarCenter.querySelector('.dsm-taskbar-placeholder');
        if (hasItems && placeholder) {
            placeholder.remove();
        } else if (!hasItems && !placeholder) {
            placeholder = document.createElement('div');
            placeholder.className = 'dsm-taskbar-placeholder small text-muted';
            placeholder.textContent = 'Tidak ada aplikasi berjalan';
            el.taskbarCenter.appendChild(placeholder);
        }
    }

    document.addEventListener('syntaxcore:taskbar-add', updateTaskbarPlaceholder);
    document.addEventListener('syntaxcore:taskbar-remove', updateTaskbarPlaceholder);

    function syncTaskbarClock() {
        if (!el.taskbarClock) {
            return;
        }
        var text = (window.adminApp && typeof window.adminApp.formatHeaderClock === 'function')
            ? window.adminApp.formatHeaderClock()
            : '';
        if (text) {
            el.taskbarClock.textContent = text;
        }
    }
    syncTaskbarClock();
    setInterval(syncTaskbarClock, 1000);

    /* ------------------------------------------------------------------ */
    /* Footer logout + wallpaper colour fix                                 */
    /* ------------------------------------------------------------------ */

    if (el.logoutFooter) {
        el.logoutFooter.addEventListener('click', function (e) {
            e.preventDefault();
            if (window.adminApp) {
                window.adminApp.handleLogout();
            }
        });
    }

    if (el.showDesktopBtn) {
        el.showDesktopBtn.addEventListener('click', function () {
            if (window.adminApp && typeof window.adminApp.toggleShowDesktop === 'function') {
                window.adminApp.toggleShowDesktop();
            }
        });
    }

    /* ------------------------------------------------------------------ */
    /* Footer Context Menu (Klik Kanan di Footer / Taskbar)                 */
    /* ------------------------------------------------------------------ */

    function syncFooterContextMenuState() {
        if (!el.footerCtxMenu) return;
        var currentStyle = (el.taskbar && el.taskbar.getAttribute('data-footer-style')) || 'dsm';
        var prefs = (window.adminApp && window.adminApp._footerPrefs)
            ? window.adminApp._footerPrefs
            : { showVersion: true, showClock: true, showUser: true };

        el.footerCtxMenu.querySelectorAll('[data-footer-action="set-style"]').forEach(function (item) {
            item.classList.toggle('is-checked', item.getAttribute('data-style') === currentStyle);
        });
        el.footerCtxMenu.querySelectorAll('[data-footer-action="toggle-pref"]').forEach(function (item) {
            var key = item.getAttribute('data-pref');
            item.classList.toggle('is-checked', prefs[key] !== false);
        });
    }

    function closeFooterContextMenu() {
        if (el.footerCtxMenu) {
            el.footerCtxMenu.classList.add('d-none');
        }
    }

    if (el.taskbar && el.footerCtxMenu) {
        el.taskbar.addEventListener('contextmenu', function (e) {
            e.preventDefault();
            e.stopPropagation();

            var desktopCtx = document.getElementById('wd-desktop-context-menu');
            if (desktopCtx) desktopCtx.classList.add('d-none');

            syncFooterContextMenuState();
            el.footerCtxMenu.classList.remove('d-none');

            var menuW = el.footerCtxMenu.offsetWidth || 230;
            var menuH = el.footerCtxMenu.offsetHeight || 260;
            var left = Math.min(e.clientX, window.innerWidth - menuW - 8);
            var top = Math.max(8, e.clientY - menuH - 6);

            el.footerCtxMenu.style.left = Math.max(8, left) + 'px';
            el.footerCtxMenu.style.top = top + 'px';
        });

        el.footerCtxMenu.addEventListener('click', function (e) {
            var item = e.target.closest('.dsm-ctx-item');
            if (!item) return;

            var action = item.getAttribute('data-footer-action');
            closeFooterContextMenu();

            if (!window.adminApp) return;

            if (action === 'set-style') {
                var style = item.getAttribute('data-style');
                window.adminApp.setFooterStyle(style, true);
                if (typeof window.adminApp.showToast === 'function') {
                    window.adminApp.showToast('Konfigurasi Taskbar', 'Gaya taskbar diubah ke ' + (style === 'windows' ? 'Windows 11' : 'DSM') + '.', 'info');
                }
            } else if (action === 'toggle-pref') {
                var prefKey = item.getAttribute('data-pref');
                window.adminApp.toggleFooterPreference(prefKey);
            } else if (action === 'show-desktop') {
                window.adminApp.toggleShowDesktop();
            } else if (action === 'open-wallpaper') {
                window.adminApp.openWallpaperWindow();
            } else if (action === 'refresh') {
                window.location.reload();
            }
        });

        document.addEventListener('click', function (e) {
            if (el.footerCtxMenu && !el.footerCtxMenu.classList.contains('d-none') && !el.footerCtxMenu.contains(e.target)) {
                closeFooterContextMenu();
            }
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                closeFooterContextMenu();
            }
        });
    }

    document.addEventListener('syntaxcore:wallpaper-updated', function (e) {
        var workspace = document.getElementById('wd-workspace');
        if (!workspace) {
            return;
        }
        var config = e.detail && e.detail.config ? e.detail.config : {};
        if (!config.type || config.type === 'none') {
            // WindowCore resets to a light colour; keep the DSM dark desktop instead.
            workspace.style.backgroundColor = '#1e1e1e';
        }
    });

    /* ------------------------------------------------------------------ */
    /* Init                                                                 */
    /* ------------------------------------------------------------------ */

    function init() {
        renderDesktop();
        renderStartPinned();
        renderStartApps();
        updateTaskbarPlaceholder();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Re-render once the WindowCore instance exists (menus are passed by the view).
    document.addEventListener('DOMContentLoaded', function () {
        setTimeout(init, 0);
    });

    window.dsmRefresh = init;
})();
