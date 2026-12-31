<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="<?= csrf_token() ?>">
    <title>DSM Synology — Control Panel</title>
    <!-- Bootstrap CSS -->
    <link rel="stylesheet" href="/assets/vendor/bootstrap/css/bootstrap.min.css">
    <!-- Font Awesome Free 6 -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.6.0/css/all.min.css">
    <!-- App CSS -->
    <link rel="stylesheet" href="/assets/css/app.css?v=<?= @filemtime(__DIR__ . '/../../../../public/assets/css/app.css') ?: '1' ?>">
    <!-- Window Core CSS (drag, resize, snap, taskbar) -->
    <link rel="stylesheet" href="/assets/css/window.css?v=<?= @filemtime(__DIR__ . '/../../../../public/assets/css/window.css') ?: '1' ?>">
    <!-- DSM Desktop Theme (loaded last so it overrides WindowCore chrome) -->
    <link rel="stylesheet" href="/assets/css/dsm.css?v=<?= @filemtime(__DIR__ . '/../../../../public/assets/css/dsm.css') ?: '1' ?>">
    <!-- DSM Desktop Icons -->
    <link rel="stylesheet" href="/assets/css/dsm-icons.css?v=<?= @filemtime(__DIR__ . '/../../../../public/assets/css/dsm-icons.css') ?: '1' ?>">
    <!-- TinyMCE 8 Rich Text Editor -->
    <script src="https://cdn.tiny.cloud/1/7i4wuhyrvzfrtssnvz3vrqtu58t05qxf4u8qaybgpfiek3yz/tinymce/8/tinymce.min.js" referrerpolicy="origin" crossorigin="anonymous"></script>
</head>

<body class="dsm-body">
    <!-- DSM Desktop Workspace -->
    <div id="wd-content" class="dsm-content">

        <!-- DSM Top Bar -->
        <header class="dsm-topbar">
            <div class="dsm-topbar-left">
                <button type="button" class="dsm-start-btn" id="dsm-start-btn" aria-label="Buka Start Menu">
                    <i class="fa-solid fa-bars"></i>
                </button>
                <span class="dsm-brand">
                    <i class="fa-solid fa-cube"></i>
                    <span>SyntaxCore DSM</span>
                </span>
            </div>
            <div class="dsm-topbar-center">
                <div class="dsm-clock" id="wd-header-clock">Mon, 12:00 PM</div>
            </div>
            <div class="dsm-topbar-right">
                <div class="position-relative me-1" id="wd-notif-wrapper">
                    <button type="button" class="dsm-icon-btn" id="wd-header-bell" aria-label="Notifikasi">
                        <i class="fa-regular fa-bell"></i>
                        <span id="wd-header-notif-badge" class="dsm-notif-badge d-none">0</span>
                    </button>
                    <div id="wd-header-notif-tray" class="dsm-notif-tray d-none">
                        <div class="dsm-notif-head">
                            <span><i class="fa-solid fa-bell me-1 text-primary"></i> Notifikasi</span>
                            <button type="button" class="btn btn-link text-secondary p-0 small" id="btn-mark-all-read">Tandai dibaca</button>
                        </div>
                        <div id="wd-notif-list" class="list-group list-group-flush overflow-auto" style="max-height: 280px; font-size: 12px;"></div>
                    </div>
                </div>
                <span class="dsm-user-info" id="wd-header-user-info">
                    <span class="text-white fw-medium"><?= htmlspecialchars($user?->name ?? 'Administrator') ?></span>
                    <span class="text-white-50 ms-1">(<span id="wd-header-role"><?= htmlspecialchars($roleName ?? 'Administrator') ?></span>)</span>
                </span>
                <button type="button" class="dsm-icon-btn" id="wd-header-logout" aria-label="Logout" title="Logout">
                    <i class="fa-solid fa-right-from-bracket"></i>
                </button>
            </div>
        </header>

        <!-- Main DSM Workspace -->
        <main id="wd-workspace" class="dsm-workspace">
            <div id="wd-workspace-backdrop" class="dsm-backdrop"></div>
            <div id="wd-workspace-dimmer" class="dsm-dimmer d-none"></div>

            <!-- DSM Desktop Icon Grid (built from the user's menu tree by dsm.js) -->
            <div id="dsm-desktop-icons" class="dsm-desktop-grid" aria-label="Ikon Desktop"></div>

            <div id="wd-snap-preview" class="dsm-snap-preview d-none"></div>
            <div id="wd-drag-drop-overlay" class="dsm-drag-overlay d-none d-flex flex-column align-items-center justify-content-center">
                <div class="dsm-card p-4 text-center border-0 shadow-lg bg-dark text-white border border-primary border-2 border-dashed" style="max-width: 380px;">
                    <i class="fa-solid fa-cloud-arrow-up display-4 text-primary mb-3"></i>
                    <h5 class="fw-bold mb-1">Lepaskan Gambar di Sini</h5>
                    <p class="text-white-50 small mb-0">Gambar akan otomatis diunggah dan dijadikan wallpaper desktop.</p>
                </div>
            </div>
            <input type="file" id="wd-wallpaper-direct-upload" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" class="d-none">

            <!-- DSM Desktop Context Menu -->
            <div id="wd-desktop-context-menu" class="dsm-context-menu d-none">
                <div class="dsm-ctx-item" id="wd-ctx-open-wallpaper"><i class="fa-regular fa-image text-primary" style="width:16px"></i><span>Ganti Background Desktop...</span></div>
                <div class="dsm-ctx-item" id="wd-ctx-direct-upload"><i class="fa-solid fa-arrow-up-from-bracket text-info" style="width:16px"></i><span>Unggah Gambar Langsung...</span></div>
                <div class="dsm-ctx-divider"></div>
                <div class="dsm-ctx-item" id="wd-ctx-refresh"><i class="fa-solid fa-arrows-rotate text-secondary" style="width:16px"></i><span>Segarkan Desktop</span></div>
                <div class="dsm-ctx-divider"></div>
                <div class="dsm-ctx-item danger" id="wd-ctx-reset-wallpaper"><i class="fa-regular fa-trash-can text-danger" style="width:16px"></i><span>Hapus Background (Reset)</span></div>
            </div>

            <div id="wd-toast-container" class="dsm-toast-container"></div>
        </main>

        <!-- DSM / Windows Taskbar -->
        <footer class="dsm-taskbar" id="wd-taskbar" data-footer-style="<?= htmlspecialchars($footerStyle ?? 'dsm') ?>">
            <div class="dsm-taskbar-left">
                <button type="button" class="dsm-taskbar-icon" id="dsm-start-tray" aria-label="Start Menu" title="Menu Utama">
                    <i class="fa-solid fa-bars"></i>
                </button>
            </div>
            <div class="dsm-taskbar-center" id="wd-active-content">
                <div class="dsm-taskbar-placeholder small text-muted">Tidak ada aplikasi berjalan</div>
            </div>
            <div class="dsm-taskbar-right">
                <span class="dsm-taskbar-version" id="wd-taskbar-version" title="Versi Program">build <?= htmlspecialchars($appVersion ?? '1.0.0') ?></span>
                <button type="button" class="dsm-taskbar-icon" id="wd-btn-wallpaper-footer" title="Ubah Background Desktop"><i class="fa-regular fa-image"></i></button>
                <span class="dsm-taskbar-clock" id="wd-taskbar-clock">12:00 PM</span>
                <span class="dsm-taskbar-user" id="wd-taskbar-user"><?= htmlspecialchars($user?->name ?? 'Administrator') ?></span>
                <button type="button" class="dsm-taskbar-icon dsm-taskbar-logout" id="wd-header-logout-footer" aria-label="Logout" title="Logout">
                    <i class="fa-solid fa-right-from-bracket"></i>
                </button>
                <button type="button" class="dsm-show-desktop-btn" id="wd-show-desktop-btn" title="Tampilkan Desktop (Minimize/Restore Semua)" aria-label="Tampilkan Desktop"></button>
            </div>
        </footer>

        <!-- Footer / Taskbar Context Menu (Klik Kanan di Footer) -->
        <div id="wd-footer-context-menu" class="dsm-context-menu d-none" role="menu" aria-label="Konfigurasi Taskbar">
            <div class="dsm-ctx-label">Gaya Taskbar</div>
            <div class="dsm-ctx-item" data-footer-action="set-style" data-style="dsm" role="menuitemradio">
                <i class="fa-solid fa-check dsm-ctx-check"></i>
                <i class="fa-solid fa-bars text-info" style="width:16px"></i>
                <span>Mode DSM (Synology)</span>
            </div>
            <div class="dsm-ctx-item" data-footer-action="set-style" data-style="windows" role="menuitemradio">
                <i class="fa-solid fa-check dsm-ctx-check"></i>
                <i class="fa-brands fa-microsoft text-primary" style="width:16px"></i>
                <span>Mode Windows 11</span>
            </div>
            <div class="dsm-ctx-divider"></div>
            <div class="dsm-ctx-label">Tampilan Tray</div>
            <div class="dsm-ctx-item" data-footer-action="toggle-pref" data-pref="showVersion" role="menuitemcheckbox">
                <i class="fa-solid fa-check dsm-ctx-check"></i>
                <i class="fa-solid fa-code-branch text-secondary" style="width:16px"></i>
                <span>Tampilkan Versi (build)</span>
            </div>
            <div class="dsm-ctx-item" data-footer-action="toggle-pref" data-pref="showClock" role="menuitemcheckbox">
                <i class="fa-solid fa-check dsm-ctx-check"></i>
                <i class="fa-regular fa-clock text-secondary" style="width:16px"></i>
                <span>Tampilkan Jam</span>
            </div>
            <div class="dsm-ctx-item" data-footer-action="toggle-pref" data-pref="showUser" role="menuitemcheckbox">
                <i class="fa-solid fa-check dsm-ctx-check"></i>
                <i class="fa-regular fa-user text-secondary" style="width:16px"></i>
                <span>Tampilkan Nama User</span>
            </div>
            <div class="dsm-ctx-divider"></div>
            <div class="dsm-ctx-item" data-footer-action="show-desktop" role="menuitem">
                <i class="fa-solid fa-check dsm-ctx-check"></i>
                <i class="fa-regular fa-window-minimize text-warning" style="width:16px"></i>
                <span>Tampilkan Desktop</span>
            </div>
            <div class="dsm-ctx-item" data-footer-action="open-wallpaper" role="menuitem">
                <i class="fa-solid fa-check dsm-ctx-check"></i>
                <i class="fa-regular fa-image text-primary" style="width:16px"></i>
                <span>Ganti Background Desktop...</span>
            </div>
            <div class="dsm-ctx-item" data-footer-action="refresh" role="menuitem">
                <i class="fa-solid fa-check dsm-ctx-check"></i>
                <i class="fa-solid fa-arrows-rotate text-secondary" style="width:16px"></i>
                <span>Segarkan Desktop</span>
            </div>
        </div>
    </div>

    <!-- DSM Main Menu (Start Menu) -->
    <div id="dsm-start-menu" class="dsm-start-menu d-none">
        <div class="dsm-start-head">
            <input type="text" id="dsm-start-search" class="dsm-start-search" placeholder="Cari aplikasi... (Enter untuk buka)">
        </div>
        <div class="dsm-start-body">
            <div class="dsm-start-col">
                <div class="dsm-start-section-label">Terbuka</div>
                <div id="dsm-start-pinned"></div>
            </div>
            <div class="dsm-start-col">
                <div class="dsm-start-section-label">Aplikasi</div>
                <div id="dsm-start-apps"></div>
            </div>
            <div class="dsm-start-col">
                <div class="dsm-start-section-label">Sistem</div>
                <a class="dsm-start-item" href="/" target="_blank" rel="noopener">
                    <i class="fa-solid fa-globe"></i><span>Lihat Website</span>
                </a>
                <button type="button" class="dsm-start-item" data-action="open_wallpaper">
                    <i class="fa-regular fa-image"></i><span>Latar Belakang</span>
                </button>
                <button type="button" class="dsm-start-item" data-action="toggle_footer_style">
                    <i class="fa-solid fa-table-columns"></i><span>Taskbar: <strong id="dsm-start-footer-mode-label"><?= ($footerStyle ?? 'dsm') === 'windows' ? 'Windows' : 'DSM' ?></strong></span>
                </button>
                <button type="button" class="dsm-start-item danger" data-action="logout">
                    <i class="fa-solid fa-right-from-bracket"></i><span>Keluar</span>
                </button>
            </div>
        </div>
    </div>

    <div style="display: none;"><?= csrf_field() ?></div>

    <!-- Bootstrap JS Bundle (tabs, collapse, accordion used by window content) -->
    <script src="/assets/vendor/bootstrap/js/bootstrap.bundle.min.js"></script>
    <!-- Window Core JS (drag, resize, snap, taskbar manager) -->
    <script src="/assets/js/window/core.js?v=<?= @filemtime(__DIR__ . '/../../../../public/assets/js/window/core.js') ?: '1' ?>"></script>
    <!-- DSM UI (start menu, desktop icons, wallpaper picker) -->
    <script src="/assets/js/dsm.js?v=<?= @filemtime(__DIR__ . '/../../../../public/assets/js/dsm.js') ?: '1' ?>"></script>
    <!-- SyntaxCore App JS -->
    <script src="/assets/js/app.js?v=<?= @filemtime(__DIR__ . '/../../../../public/assets/js/app.js') ?: '1' ?>"></script>

    <script>
        document.addEventListener('DOMContentLoaded', function () {
            window.adminApp = new Core("init", {
                appVersion: "<?= htmlspecialchars($appVersion ?? '1.0.0') ?>",
                userName: "<?= htmlspecialchars($user?->name ?? 'Administrator') ?>",
                userEmail: "<?= htmlspecialchars($user?->email ?? '') ?>",
                userRole: "<?= htmlspecialchars($roleName ?? 'Administrator') ?>",
                roleSlug: "<?= htmlspecialchars($roleSlug ?? 'admin') ?>",
                footer: {
                    active: true,
                    style: "<?= htmlspecialchars($footerStyle ?? 'dsm') ?>"
                },
                menus: <?= json_encode($menus ?? []) ?>
            });
        });
    </script>
</body>
</html>
