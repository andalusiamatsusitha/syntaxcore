# Controller Response Conventions

## Base class and return types

Application controllers extend `Core\Controller\Controller` (namespace `App\Controllers\{Web,Admin,Api}`) and declare `Response` return types on actions:

```php
class ExampleController extends Controller
{
    public function index(Request $request): Response
    {
        return $this->view(['items' => []]);
    }
}
```

Use the inherited helpers — do not construct `Response` objects or render views by hand:

- `$this->view()` — automatic view resolution
- `$this->view('web.pages.news_index', $data)` — explicit dotted view name for shared templates
- `$this->json($data, $status)` — JSON responses
- `$this->redirect('/admin')` — redirects

## Automatic view resolution

`$this->view()` maps the controller namespace + class + action method to a view path. `Controller` suffix is stripped, segments become lowercase:

```text
App\Controllers\Web\HomeController::index   -> resources/views/web/home/index.php
App\Controllers\Admin\AuthController::showLogin -> resources/views/admin/auth/show-login.php
```

- Prefer `$this->view([...])` for one-off pages.
- Use an explicit dotted path (e.g. `'web.pages.news_index'`) when several actions/templates share a view.
- Data is passed as an associative array and extracted inside the view; views access it as plain variables.
- View validation errors are returned as HTML with the status code as the third argument: `$this->view('admin.auth.login', ['error' => '...'], 422)`.

## JSON envelope and status codes

Admin and CMS API endpoints always return the same envelope:

```php
// success
return $this->json([
    'status' => 'success',
    'message' => 'Berita berhasil dibuat.',   // optional on GETs
    'data' => $news->toArray(),                // or a resource-specific key
], 201);

// failure
return $this->json([
    'status' => 'error',
    'message' => 'Judul berita wajib diisi.',
], 422);
```

Status code contract used across `app/Controllers/Admin`:

| Case | Code |
|---|---|
| Successful read / update / delete | `200` |
| Successful create | `201` |
| Validation failure, uniqueness conflict, protected-record refusal | `422` |
| Missing route parameter or record | `404` |
| Role/ownership refusal | `403` |
| Invalid or expired session | `401` |
| Filesystem/persistence failure | `500` |

Keep list endpoints consistent too: `status`, a collection key (`data`, `users`, `logs`, ...), and optional `pagination`, `total`, `module`, `authorized_role` fields as seen in `DashboardController` and `CmsController`.

## Input handling and validation

- Read input with `$request->input('key', $default)`, route parameters with `$request->param('id')`, query strings with `$request->query('key')`.
- Trim and cast at the boundary: `trim((string) $request->input('name', ''))`, `(int) $request->param('id')`.
- Validate inline and return an error response immediately; there is no FormRequest/Validator layer in Core.
- Check `$request->has('field')` when distinguishing "omitted" from "set to empty" on updates.
- Uniqueness checks exclude the current record (`$existing && (int) $existing->id !== $id`).

## HTML form endpoints vs JSON callers

Public form actions (e.g. `CmsPublicController::submitComment`) branch on `$request->wantsJson()`:

- JSON caller → `$this->json([...], 201|422|403)`
- Browser form → session flash (`$_SESSION['comment_flash']`) and `header('Location: ...')` redirect

When adding a browser-facing form action, mirror this dual behavior instead of returning JSON unconditionally.

## Evidence

- `core/Controller/Controller.php` (view resolution, `json()`, `redirect()`)
- `app/Controllers/Admin/CmsController.php` (full CRUD envelope and code mapping)
- `app/Controllers/Admin/DashboardController.php`, `app/Controllers/Admin/AuthController.php`
- `app/Controllers/Web/CmsPublicController.php` (view + JSON branching)
- `app/Controllers/Web/HomeController.php` (automatic view resolution)
