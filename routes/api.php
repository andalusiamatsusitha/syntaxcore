<?php

use App\Controllers\Api\AiController;
use Core\Routing\Router;

/** @var Router $router */

$router->get('/v1/status', function () {
    return [
        'status' => 'success',
        'api_version' => 'v1',
        'message' => 'SyntaxCore API is online',
    ];
});

// AI test surface backed by the self-hosted FreeLLMAPI router.
$router->get('/v1/ai/health', [AiController::class, 'health']);
$router->post('/v1/ai/chat', [AiController::class, 'chat']);
