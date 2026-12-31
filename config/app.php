<?php

return [
    'name' => getenv('APP_NAME') ?: 'SyntaxCore',
    'version' => getenv('APP_VERSION') ?: '1.0.0',
    'footer_style' => getenv('DESKTOP_FOOTER_STYLE') ?: 'dsm',
    'env' => getenv('APP_ENV') ?: 'development',
    'debug' => filter_var(getenv('APP_DEBUG') ?: true, FILTER_VALIDATE_BOOLEAN),
    'url' => getenv('APP_URL') ?: 'http://localhost:8000',
    'timezone' => 'Asia/Jakarta',
];
