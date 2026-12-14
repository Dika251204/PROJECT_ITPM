<?php
require_once __DIR__ . '/csrf.php';

final class AuthInputError extends RuntimeException {}

function authString(array $input, string $key): string {
    $v = $input[$key] ?? '';
    if (!is_string($v)) throw new AuthInputError('Input tidak valid', 422);
    return $v;
}
function authEmail(array $input): string {
    $email = strtolower(trim(authString($input, 'email')));
    if (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new AuthInputError('Email tidak valid', 422);
    }
    return $email;
}
function registerAccount(array $input): array {
    $name = trim(authString($input, 'nama'));
    $email = authEmail($input);
    $password = authString($input, 'password');
    $phone = trim(authString($input, 'nomor_telepon'));
    $role = authString($input, 'role') ?: 'user';
    if ($name === '' || mb_strlen($name) > 150) throw new AuthInputError('Nama tidak valid', 422);
    if (strlen($password) < 8 || strlen($password) > 72 || str_contains($password, "\0")) throw new AuthInputError('Password harus 8-72 byte', 422);
    if ($phone !== '' && !preg_match('/^\+?[0-9][0-9 ()-]{5,23}$/D', $phone)) throw new AuthInputError('Nomor telepon tidak valid', 422);
    if (!in_array($role, ['user','penjual'], true)) throw new AuthInputError('Role tidak diizinkan', 403);
    $phone = $phone === '' ? null : $phone;
    $hash = password_hash($password, PASSWORD_DEFAULT);
    $db = apiDatabase();
    $stmt = $db->prepare('INSERT INTO users (nama,email,password,role,nomor_telepon) VALUES (?,?,?,?,?)');
    $stmt->bind_param('sssss', $name,$email,$hash,$role,$phone);
    try { $stmt->execute(); } catch (mysqli_sql_exception $e) {
        if ($e->getCode() === 1062) throw new AuthInputError('Email sudah terdaftar', 409);
        throw $e;
    } finally { $stmt->close(); }
    return ['id_user'=>$db->insert_id,'nama'=>$name,'email'=>$email,'role'=>$role,'nomor_telepon'=>$phone];
}
function loginAccount(array $input): array {
    $email = authEmail($input);
    $password = authString($input, 'password');
    if ($password === '' || strlen($password)>72 || str_contains($password,"\0")) throw new AuthInputError('Email atau password salah', 401);
    $db = apiDatabase();
    $stmt = $db->prepare('SELECT id_user,nama,email,password,role,status_akun FROM users WHERE email=? LIMIT 1');
    $stmt->bind_param('s',$email); $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc(); $stmt->close();
    // A fixed dummy hash reduces timing differences for nonexistent accounts.
    $hash = $user['password'] ?? '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';
    $valid = password_verify($password,$hash);
    if (!$user || !$valid || $user['status_akun'] !== 'aktif') throw new AuthInputError('Email atau password salah',401);
    startApiSession();
    if (!session_regenerate_id(true)) throw new RuntimeException('Session regeneration failed');
    $_SESSION = ['id_user'=>(int)$user['id_user'],'nama'=>$user['nama'],'role'=>$user['role']];
    unset($user['password']);
    return $user;
}
function endAccountSession(): void {
    startApiSession();
    $_SESSION = [];
    $p = session_get_cookie_params();
    setcookie(session_name(), '', ['expires'=>time()-3600,'path'=>$p['path'],'domain'=>$p['domain'],'secure'=>$p['secure'],'httponly'=>$p['httponly'],'samesite'=>$p['samesite'] ?: 'Lax']);
    session_destroy();
}
function authApiAction(callable $action): void {
    try { $action(); } catch (AuthInputError $e) { apiResponse(false,$e->getMessage(),null,$e->getCode()); }
}
function authFormCsrf(): void {
    startApiSession();
    $token = $_POST['csrf_token'] ?? null;
    $expected = $_SESSION['csrf_token'] ?? null;
    if (!is_string($token) || !is_string($expected) || $expected === '' || !hash_equals($expected,$token)) {
        throw new AuthInputError('Token keamanan tidak valid. Muat ulang halaman.',403);
    }
}
function authFormError(Throwable $e): never {
    $known = $e instanceof AuthInputError;
    if (!$known) error_log($e->getMessage());
    http_response_code($known ? $e->getCode() : 500);
    header('Content-Type: text/plain; charset=utf-8');
    exit($known ? $e->getMessage() : 'Terjadi kesalahan pada server');
}
