<?php
require_once __DIR__.'/order_service.php';requireMethod('GET');
authApiAction(function(){paymentReadProof(requireRole('user','admin'),catalogId($_GET['id']??null));});
