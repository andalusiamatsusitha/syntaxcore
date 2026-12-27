# Model and Database Access Conventions

## Model shape

Application models live in `app/Models/`, use namespace `App\Models`, and extend `Core\Database\Model`:

```php
class News extends Model
{
    protected ?string $table = 'news';
    protected string $primaryKey = 'id';

    protected array $fillable = [
        'category_id', 'user_id', 'title', 'slug', /* ... */
        'created_at', 'updated_at',
    ];
}
```

- Always declare `$table` explicitly; do not rely on the automatic pluralization fallback.
- Declare every mass-assignable column in `$fillable`. `fill()` silently drops columns not listed; use `forceFill()` only for trusted database hydration or system fields.
- Core models have **no automatic timestamps**: controllers set `created_at` / `updated_at` explicitly in the `create()` / `update()` payload.

## Static finders and relations

Custom lookups are static methods that reuse `static::where()` and return the first row or `null`:

```php
public static function findBySlug(string $slug): ?static
{
    $results = static::where('slug', '=', $slug);
    return $results[0] ?? null;
}
```

Relations are plain methods with explicit return types — no ORM relationship DSL:

```php
public function category(): ?Category
{
    return empty($this->category_id) ? null : Category::find($this->category_id);
}
```

- `find`/`where` return hydrated model instances; `where` returns an array.
- Use `Model::create([...])` for inserts and `$model->update([...])` for updates.
- Pivot relations (e.g. tags, role menus) get explicit `syncTags()` / `syncMenus()` methods using `DELETE` + multi-row `INSERT` with bound values.

## Custom SQL

Complex queries use `Core\Database\Connection`, never a new PDO instance:

```php
$rows = Connection::select(
    "SELECT * FROM `news` WHERE `status` = ? AND `category_id` = ? ORDER BY `id` DESC",
    ['published', $categoryId]
);
$row  = Connection::selectOne("SELECT COUNT(*) as cnt FROM `news` WHERE `category_id` = ?", [$id]);
Connection::statement("UPDATE `news` SET `views_count` = `views_count` + 1 WHERE `id` = ?", [$id]);
```

- Always bind user values with `?` placeholders; never interpolate request data into SQL.
- Table/column identifiers are validated and escaped by `Model::escapeIdentifier()` when using the model API. In raw SQL, hand-write only fixed identifiers (backticks), never dynamic ones.
- Joined/aliased rows that are not model columns are hydrated manually without polluting `$fillable`:

```php
$model = new static();
$model->forceFill($row);
$model->original = $row;
```

- Return typed values at the boundary: `(int) ($row['cnt'] ?? 0)`, `(int) $row['id']`, nullable ints for `parent_id`/`user_id`.
- Search filtering follows the existing `LIKE` wildcard pattern: `$params[] = "%{$search}%"` bound, never concatenated.
- Pagination limits are clamped before binding: `max(1, min(100, (int) $request->query('limit', 15)))`.

## Security-sensitive model behavior

- Passwords are hashed with `password_hash(..., PASSWORD_BCRYPT)` via `setPassword()` and checked with `verifyPassword()`; never assign password hashes directly from request input.
- Serialization hides secrets: `User::toArray()` unsets `password` and appends role fields. Override `toArray()` the same way for any model with sensitive columns.
- Authorization data is derived from the role model (`role()`, `roleSlug()`, `roleLevel()`, `hasRole()`, `hasMinLevel()`), not hardcoded role checks in Core.

## Evidence

- `core/Database/Model.php` (fill/forceFill, escaping, find/where/save/delete)
- `app/Models/User.php`, `app/Models/News.php`, `app/Models/Category.php`, `app/Models/PublicMenu.php`
- `app/Controllers/Admin/CmsController.php`, `app/Services/MenuService.php` (query building and hydration)
- `tests/run.php` (fillable, operator allowlist, identifier escaping, sort-direction safety tests)
