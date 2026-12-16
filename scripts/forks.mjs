// [chapter, replay, required landmark, excluded landmark]. A minus sign drags backwards.
export function forkRoutes(routes) {
  return [
    [3, 'arm_tip #palace_arm seal_1 arm_tip #palace_arm bell_seal east_b #palace_arm lift_seal east_b -palace_arm arm_tip #palace_arm north_lift_top #north_lift goal', 'spire_walk_0', 'prism_btn'],
    [4, '@1 lift_a_top #lift_a @0 east_seal lift_a_top #lift_a clutch_tile lift_a_top -lift_a @3 top_e #top_arm goal', 'top_e', 'keystone'],
    [5, routes[4].replace('gb_c #split_span #gear_b', '#gear_a #gear_a gear_balcony_0'), 'gear_balcony_0', 'a2_opt'],
    [6, 'plate #crow_lift #roost_arm #crow_bell #roost_arm #crow_lift crow_lift_top #crow_lift goal', 'perch_stairs_0', 'west2'],
    [7, routes[6].replace('#totem_ferry west_seal #totem_ferry #totem_ferry',
      'totem_top #totem_ferry #totem_ferry #totem_ferry west_seal stone3'), 'totem_top', 'stone0'],
    [8, routes[7].replace('#tide_arch #tide_arch #tide_arch #tower_latch core_seal',
      '-float_barge fb_tile #float_barge core_seal fb_tile -float_barge dry_quay_3'), 'dry_pier', 'dry_1'],
    [9, routes[8].replace('a2_prism #orr_b a2_portal_a', '#orr_a south_arcade_0 #orr_b #orr_b'), 'north_arcade_0', 'a2_portal_b2'],
    [10, routes[9].replace('#tower_latch bal_a_top #bal_a bal_b_top #bal_b',
      '#tower_latch #crow_arm #bal_b high_walk_0'), 'high_walk_0', 'a2_db']
  ];
}
