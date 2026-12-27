<?php

namespace App\Controllers\Web;

use Core\Controller\Controller;
use Core\Http\Request;
use Core\Http\Response;

class AiChatController extends Controller
{
    /**
     * GET /ai
     *
     * Standalone chat surface backed by /api/v1/ai/*. Deliberately not part of
     * the public school navigation: the shell, styles and script are its own.
     */
    public function index(Request $request): Response
    {
        return $this->view('web/ai/index', [
            'appName' => 'SyntaxCore',
        ]);
    }
}
