<?php

namespace App\Controllers\Api;

use App\Services\LlmService;
use Core\Controller\Controller;
use Core\Http\Request;
use Core\Http\Response;
use RuntimeException;

class AiController extends Controller
{
    /**
     * GET /api/v1/ai/health
     *
     * Proves the application can reach the FreeLLMAPI router and reports
     * which models currently have a usable provider key.
     */
    public function health(LlmService $llm): Response
    {
        try {
            $data = $llm->health();
        } catch (RuntimeException $e) {
            return $this->json([
                'status' => 'error',
                'message' => $e->getMessage(),
                'data' => ['reachable' => false],
            ], $this->upstreamStatus($e));
        }

        return $this->json([
            'status' => 'success',
            'message' => 'FreeLLMAPI router terjangkau.',
            'data' => ['reachable' => true] + $data,
        ]);
    }

    /**
     * POST /api/v1/ai/chat
     *
     * One simple job: send a prompt, receive the model answer. Accepts
     * `prompt` (required), `system` and `model` (optional, default "auto").
     */
    public function chat(Request $request, LlmService $llm): Response
    {
        $prompt = trim((string) $request->input('prompt', ''));

        if ($prompt === '') {
            return $this->json([
                'status' => 'error',
                'message' => 'Field prompt wajib diisi.',
            ], 422);
        }

        $system = $request->input('system');
        $model = $request->input('model');

        try {
            $data = $llm->chat(
                $prompt,
                is_string($system) ? $system : null,
                is_string($model) ? $model : null
            );
        } catch (RuntimeException $e) {
            return $this->json([
                'status' => 'error',
                'message' => $e->getMessage(),
            ], $this->upstreamStatus($e));
        }

        return $this->json([
            'status' => 'success',
            'message' => 'Jawaban AI berhasil dibuat.',
            'data' => $data,
        ]);
    }

    /**
     * POST /api/v1/ai/conversation
     *
     * Multi-turn counterpart to /chat, used by the chat UI. Accepts
     * `messages` (array of {role, content}), plus optional `system` and `model`.
     */
    public function conversation(Request $request, LlmService $llm): Response
    {
        $messages = $request->input('messages');

        if (!is_array($messages) || $messages === []) {
            return $this->json([
                'status' => 'error',
                'message' => 'Field messages wajib berupa array dengan minimal satu pesan.',
            ], 422);
        }

        $hasUserMessage = false;
        foreach ($messages as $message) {
            if (!is_array($message)) {
                continue;
            }

            $role = strtolower(trim((string) ($message['role'] ?? '')));
            $content = is_string($message['content'] ?? null) ? trim((string) $message['content']) : '';

            if ($role === 'user' && $content !== '') {
                $hasUserMessage = true;
                break;
            }
        }

        if (!$hasUserMessage) {
            return $this->json([
                'status' => 'error',
                'message' => 'Percakapan harus berisi minimal satu pesan dari pengguna.',
            ], 422);
        }

        $system = $request->input('system');
        $model = $request->input('model');

        try {
            $data = $llm->conversation(
                $messages,
                is_string($system) ? $system : null,
                is_string($model) ? $model : null
            );
        } catch (RuntimeException $e) {
            return $this->json([
                'status' => 'error',
                'message' => $e->getMessage(),
            ], $this->upstreamStatus($e));
        }

        return $this->json([
            'status' => 'success',
            'message' => 'Jawaban AI berhasil dibuat.',
            'data' => $data,
        ]);
    }

    /**
     * Map a router failure onto a meaningful HTTP status.
     */
    protected function upstreamStatus(RuntimeException $e): int
    {
        $code = (int) $e->getCode();

        return in_array($code, [429, 502, 503], true) ? $code : 502;
    }
}
