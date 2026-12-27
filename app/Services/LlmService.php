<?php

namespace App\Services;

use Core\Application\Container;
use RuntimeException;

class LlmService
{
    /**
     * Maximum number of messages forwarded to the router. Older turns are
     * dropped so a long chat cannot grow into an unbounded prompt.
     */
    protected const MAX_HISTORY = 24;

    protected string $baseUrl;
    protected string $apiKey;
    protected string $model;
    protected int $timeout;

    public function __construct(?string $baseUrl = null, ?string $apiKey = null, ?string $model = null, ?int $timeout = null)
    {
        $container = Container::getInstance();
        $config = ($container && method_exists($container, 'config')) ? (array) $container->config('ai', []) : [];

        $this->baseUrl = rtrim((string) ($baseUrl ?? $config['base_url'] ?? 'http://127.0.0.1:3001'), '/');
        $this->apiKey = (string) ($apiKey ?? $config['api_key'] ?? '');
        $this->model = (string) ($model ?? $config['model'] ?? 'auto');
        $this->timeout = (int) ($timeout ?? $config['timeout'] ?? 60);
    }

    /**
     * Send a single prompt to the router and return the normalized answer.
     *
     * @throws RuntimeException when the router is unreachable or refuses the request.
     */
    public function chat(string $prompt, ?string $system = null, ?string $model = null): array
    {
        $prompt = trim($prompt);
        if ($prompt === '') {
            throw new RuntimeException('Prompt tidak boleh kosong.');
        }

        return $this->conversation([['role' => 'user', 'content' => $prompt]], $system, $model);
    }

    /**
     * Send a full multi-turn conversation and return the normalized answer.
     *
     * @param array<int, array{role?: mixed, content?: mixed}> $messages
     *
     * @throws RuntimeException
     */
    public function conversation(array $messages, ?string $system = null, ?string $model = null): array
    {
        $history = $this->normalizeMessages($messages);

        if ($history === []) {
            throw new RuntimeException('Percakapan tidak memiliki pesan yang bisa dikirim.');
        }

        $payload = [];
        if ($system !== null && trim($system) !== '') {
            $payload[] = ['role' => 'system', 'content' => trim($system)];
        }
        $payload = array_merge($payload, $history);

        $response = $this->request('POST', '/v1/chat/completions', [
            'model' => $this->resolveModel($model),
            'messages' => $payload,
        ]);

        return $this->normalizeAnswer($response);
    }

    /**
     * Confirm the router answers and report which models are usable right now.
     */
    public function health(): array
    {
        $payload = $this->request('GET', '/v1/models');
        $models = is_array($payload['data'] ?? null) ? $payload['data'] : [];
        $available = array_values(array_filter(
            $models,
            static fn ($model) => is_array($model) && !empty($model['available'])
        ));

        return [
            'base_url' => $this->baseUrl,
            'model' => $this->model,
            'key_configured' => $this->apiKey !== '',
            'total_models' => count($models),
            'available_models' => count($available),
            'models' => array_map(static fn ($model) => (string) ($model['id'] ?? ''), $available),
        ];
    }

    protected function resolveModel(?string $model): string
    {
        return ($model !== null && trim($model) !== '') ? trim($model) : $this->model;
    }

    /**
     * Keep only well-formed user/assistant/system turns, then trim to the tail.
     */
    protected function normalizeMessages(array $messages): array
    {
        $clean = [];

        foreach ($messages as $message) {
            if (!is_array($message)) {
                continue;
            }

            $role = strtolower(trim((string) ($message['role'] ?? '')));
            if (!in_array($role, ['user', 'assistant', 'system'], true)) {
                continue;
            }

            $content = $message['content'] ?? null;

            // Accept the content-parts form as well as a plain string.
            if (is_array($content)) {
                $parts = [];
                foreach ($content as $part) {
                    if (is_array($part) && isset($part['text']) && is_string($part['text'])) {
                        $parts[] = $part['text'];
                    }
                }
                $content = implode("\n", $parts);
            }

            if (!is_string($content)) {
                continue;
            }

            $content = trim($content);
            if ($content === '') {
                continue;
            }

            $clean[] = ['role' => $role, 'content' => $content];
        }

        return count($clean) > static::MAX_HISTORY
            ? array_slice($clean, -static::MAX_HISTORY)
            : $clean;
    }

    /**
     * Pull the answer out of an OpenAI-compatible completion payload.
     *
     * @throws RuntimeException
     */
    protected function normalizeAnswer(array $payload): array
    {
        $content = $payload['choices'][0]['message']['content'] ?? null;
        if (!is_string($content)) {
            throw new RuntimeException('FreeLLMAPI tidak mengembalikan konten jawaban.');
        }

        return [
            'content' => $content,
            'model' => (string) ($payload['model'] ?? ''),
            'routed_via' => $payload['_routed_via'] ?? null,
            'usage' => $payload['usage'] ?? null,
            'execution_id' => $payload['execution_id'] ?? null,
        ];
    }

    /**
     * Perform one HTTP call against the router and decode its JSON body.
     *
     * @throws RuntimeException
     */
    protected function request(string $method, string $path, ?array $body = null): array
    {
        if ($this->apiKey === '') {
            throw new RuntimeException('FREELLMAPI_KEY belum dikonfigurasi.');
        }

        if (!extension_loaded('curl')) {
            throw new RuntimeException('Ekstensi curl PHP tidak tersedia.');
        }

        $headers = [
            'Authorization: Bearer ' . $this->apiKey,
            'Accept: application/json',
        ];

        $options = [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT => $this->timeout,
        ];

        if ($method === 'POST') {
            $headers[] = 'Content-Type: application/json';
            $options[CURLOPT_POST] = true;
            $options[CURLOPT_POSTFIELDS] = json_encode($body ?? [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }

        $options[CURLOPT_HTTPHEADER] = $headers;

        $handle = curl_init($this->baseUrl . $path);
        curl_setopt_array($handle, $options);

        $raw = curl_exec($handle);
        $status = (int) curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
        $error = curl_error($handle);
        curl_close($handle);

        if ($raw === false) {
            throw new RuntimeException('Gagal menghubungi FreeLLMAPI: ' . ($error !== '' ? $error : 'unknown error'));
        }

        $decoded = json_decode((string) $raw, true);

        if ($status >= 400) {
            $message = is_array($decoded) && isset($decoded['error']['message'])
                ? (string) $decoded['error']['message']
                : 'FreeLLMAPI mengembalikan HTTP ' . $status;

            // Preserve the upstream status so callers can distinguish
            // "rate limited" / "no providers" from a transport failure.
            throw new RuntimeException($message, $status);
        }

        if (!is_array($decoded)) {
            throw new RuntimeException('Respons FreeLLMAPI bukan JSON yang valid.');
        }

        return $decoded;
    }
}
