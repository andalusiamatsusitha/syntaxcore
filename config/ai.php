<?php

return [
    /*
    |--------------------------------------------------------------------------
    | FreeLLMAPI Router
    |--------------------------------------------------------------------------
    |
    | Credentials for the self-hosted FreeLLMAPI router. From inside the app
    | container the router is reachable by container name; from the host use
    | http://127.0.0.1:3001.
    |
    */
    'base_url' => getenv('FREELLMAPI_URL') ?: 'http://freellmapi-freellmapi-1:3001',

    'api_key' => getenv('FREELLMAPI_KEY') ?: '',

    // "auto" lets the router pick a healthy model, so a single rate-limited
    // provider does not break the request.
    'model' => getenv('FREELLMAPI_MODEL') ?: 'auto',

    'timeout' => (int) (getenv('FREELLMAPI_TIMEOUT') ?: 60),
];
