<?php
require_once __DIR__.'/order_service.php';requireMethod('GET');header('Cache-Control: no-store');
authApiAction(function(){$actor=requireRole('user');apiResponse(true,'Riwayat tersedia',isset($_GET['id'])?orderDetail($actor,catalogId($_GET['id'])):orderList($actor,$_GET));});
