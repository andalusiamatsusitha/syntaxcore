# Route and Middleware Organization

## Route files and prefixes

Routes are split by context and mounted in `bootstrap/app.php`:

| File | Mounted under | Notes |
|---|---|---|
| `routes/admin.php` | `/admin` | Registered first |
| `routes/api.php` | `/api` | Registered second |
| `routes/web.php` | no prefix | Registered **last**, because it contains catch-all routes like `/{slug}` |

Add new endpoints to the file matching their context (Web, Admin, API). Do not create additional route files or a second router.

Example of the loading contract (`bootstrap/app.php`):

```php
$router->group(['prefix' => 'admin'], fn ($router) => require "{$routesPath}/admin.php");
$router->group(['prefix' => 'api'],   fn ($router) => require "{$routesPath}/api.php");
require "{$routesPath}/web.php";
```

## Admin middleware nesting

`routes/admin.php` is wrapped in a fixed order. Preserve it when adding routes:

```text
csrf
└── guest        (login form + login POST)
└── auth
    ├── shared authenticated routes (dashboard, profile, notifications, logout)
    ├── role:admin,superadmin  (users, roles, reports, CMS)
    └── role:superadmin        (database, settings)
```

- Every state-changing admin route stays inside the `csrf` group; never register a POST/PUT/DELETE outside it.
- Any new admin screen goes inside the `auth` group, then the narrowest `role:` group that fits.
- Never bypass middleware by checking auth or roles manually in a controller when a middleware group exists.

## Middleware declarations

- Aliases and execution priority live in `config/middleware.php` (`auth`, `guest`, `csrf`, `role`, `level`).
- Routes reference aliases; they never instantiate middleware classes.
- Parameterized middleware receives route arguments as variadic parameters, e.g. `role:admin,superadmin` resolves to `handle(Request $request, Closure $next, ...$roles)`.
- New middleware implements `Core\Middleware\MiddlewareInterface` and lives in `app/Middleware/`:

```php
class ExampleMiddleware implements MiddlewareInterface
{
    public function handle(Request $request, Closure $next): mixed
    {
        return $next($request);
    }
}
```

- For admin JSON callers, return `401` unauthenticated / `403` forbidden JSON responses when `$request->wantsJson()`; otherwise redirect to `/admin/login`. Follow the existing pattern in `app/Middleware/Authenticate.php` and `app/Middleware/RequireRole.php`.

## Evidence

- `bootstrap/app.php`, `routes/admin.php`, `routes/web.php`, `routes/api.php`
- `config/middleware.php`, `app/Middleware/RequireRole.php`, `app/Middleware/VerifyCsrfToken.php`
- `tests/run.php` exercises routes through `Kernel::handle()` with synthetic `Request` objects
