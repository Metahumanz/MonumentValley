// [chapter, replay, required landmark, excluded landmark]. A minus sign drags backwards.
export function forkRoutes(routes) {
  return [
    [5, routes[4].replace('gb_c #gear_b @3 a2_top', 'a2_mid #gear_a @3 gear_balcony_0 a2_top'), 'gear_balcony_0', 'a2_opt'],
    [6, routes[5].replace('west5 #rook_pillar -rook_pillar', 'pil_low_s #rook_pillar perch_landing -rook_pillar perch_stairs_0'), 'perch_stairs_0', 'west2'],
    [7, routes[6].replace('#totem_ferry west_seal #totem_ferry #totem_ferry',
      'totem_top #totem_ferry #totem_ferry #totem_ferry west_seal stone3'), 'totem_top', 'stone0'],
    [8, routes[7].replace('#tide_arch #tide_arch #tide_arch #tower_latch core_seal',
      '-float_barge fb_tile #float_barge core_seal fb_tile -float_barge dry_quay_3').replace('#sluice #float_barge #core_arm','#sluice #float_barge #float_barge #core_arm'), 'dry_pier', 'dry_1'],
    [9, routes[8].replace('a2_prism #orr_b a2_portal_a', '#orr_a south_arcade_0 #orr_b #orr_b').replace('a2_top #orr_a #orr_b','a2_top'), 'north_arcade_0', 'a2_portal_b2'],
    [10, routes[9].replace('#tower_latch bal_a_top #bal_a bal_b_top #bal_b',
      '#tower_latch #crow_arm #bal_b high_walk_0'), 'high_walk_0', 'a2_db']
  ];
}
