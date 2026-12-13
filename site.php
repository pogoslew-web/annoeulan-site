<?php
/*
 * Annoeu'LAN — données publiques du site, gérées depuis admin.php.
 *   GET  site.php                                    annonce, actualités, règles, état des jeux, tournois, réglages publics
 *   POST action=register   tid, name                 s'inscrire à un tournoi ouvert
 *   POST action=unregister tid, name                 se désinscrire (même pseudo)
 */
require __DIR__ . '/lib/annoeulan.php';

function public_site() {
    $s = al_site();
    $tour = [];
    foreach ($s['tournaments'] as $t) {
        if (!empty($t['hidden'])) continue;
        $tour[] = [
            'id' => $t['id'], 'name' => $t['name'], 'game' => $t['game'], 'game_name' => $t['game_name'] ?? '',
            'date' => $t['date'], 'format' => $t['format'], 'description' => $t['description'],
            'max' => (int)$t['max'], 'status' => $t['status'], 'winner' => $t['winner'] ?? '',
            'players' => array_map(function ($p) { return $p['name']; }, $t['players']),
        ];
    }
    usort($tour, function ($a, $b) {
        $rank = ['open' => 0, 'running' => 1, 'closed' => 2, 'done' => 3];
        return [$rank[$a['status']] ?? 9, $a['date']] <=> [$rank[$b['status']] ?? 9, $b['date']];
    });
    $news = $s['news'];
    if (is_array($news)) {
        usort($news, function ($a, $b) { return [!empty($b['pinned']), $b['date']] <=> [!empty($a['pinned']), $a['date']]; });
    }
    return [
        'ok' => true, 'api' => 'annoeulan-site', 'version' => 1,
        'announcement' => $s['announcement'], 'news' => $news, 'rules' => $s['rules'],
        'games' => (object)$s['games'], 'tournaments' => $tour,
        'settings' => ['server_ip' => $s['settings']['server_ip'], 'next_lan' => $s['settings']['next_lan'],
                       'lan_name' => $s['settings']['lan_name'], 'vote_admin_only' => (bool)$s['settings']['vote_admin_only']],
        'admin' => al_is_admin(),
    ];
}

$action = $_POST['action'] ?? '';
if ($action === '') al_json(public_site());

$tid = preg_replace('/[^a-f0-9]/', '', (string)($_POST['tid'] ?? ''));
$name = al_name($_POST['name'] ?? '');
if ($name === '') al_json(['ok' => false, 'error' => 'Indique ton pseudo.'], 400);

try {
    $err = al_site_update(function (&$d) use ($action, $tid, $name) {
        foreach ($d['tournaments'] as &$t) {
            if ($t['id'] !== $tid || !empty($t['hidden'])) continue;
            $idx = null;
            foreach ($t['players'] as $i => $p) if (al_lower($p['name']) === al_lower($name)) $idx = $i;
            if ($action === 'register') {
                if ($t['status'] !== 'open') return 'Les inscriptions sont fermées.';
                if ($idx !== null) return 'Ce pseudo est déjà inscrit.';
                if ((int)$t['max'] > 0 && count($t['players']) >= (int)$t['max']) return 'Le tournoi est complet.';
                $t['players'][] = ['name' => $name, 'at' => time()];
                return '';
            }
            if ($action === 'unregister') {
                if ($t['status'] !== 'open') return 'Les inscriptions sont fermées : demande à l’organisateur.';
                if ($idx === null) return 'Ce pseudo n’est pas inscrit.';
                array_splice($t['players'], $idx, 1);
                return '';
            }
            return 'Action inconnue.';
        }
        return 'Tournoi introuvable.';
    });
} catch (RuntimeException $e) {
    al_json(['ok' => false, 'error' => $e->getMessage()], 500);
}
if ($err !== '') al_json(['ok' => false, 'error' => $err] + public_site(), 409);
al_json(public_site());
