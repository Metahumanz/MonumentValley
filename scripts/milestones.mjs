export const milestones = [
  'plate1 plate2 db_tile summit_lift_top goal',
  'slide_low plate arm_c slide_high sanc_1 act_portal a2_seal a2_db a2_lift_top goal',
  'seal_1 bell_seal prism_btn lift_seal sum_db north_lift_top goal',
  'lift_a_top arcade_walk east_seal clutch_tile keystone top_c goal',
  'bell_seal act_portal a2_mid a2_clutch idler_1 idler_2 a2_opt a2_top goal',
  'gallery causeway approach elbow_c west_deck belfry_deck sky_c counterspan_deck sky_walk act_portal porch sun_hub sun_lip east_deck fork_hub wing_key far_deck moon_lip moon_hub spire_deck act2_portal quay quay_mid quay_end stern bow crane_deck horn_hub cliff_key ridge_deck crown_walk crown_lip vane_hub goal',
  'shrine_seal e_roof_s nw_tower act_portal west_shrine e_top1 north_terrace act2_portal a3_west_shrine a3_east_shrine a3_wr_3 a3_roof_key goal',
  'high_seal plate act_portal fb_tile tide_toggle dry_2 dry_1 core_seal buoy_gate ca_c core_lift_top goal',
  'wall_e_seal west_wall_seal act_portal a2_wall_clutch ob_c a2_top act2_portal a3_cube_face a3_as_c a3_wall_seal a3_wu1 a3_spire_roof a3_spire_n a3_north_pier goal',
  'key_0 ferry wind_seat wind_seal wind_pier_0 high_seal act1_portal near_top reed_bar1 far_top landing west_bank cloud_turn1 act2_portal step clock_seat sky_roof west_reed1 choir_seal gallery east_reed1 gallery_end east_pier crown_bar1 north_seal reed_key_0 summit_top goal'
].map(line => line.split(' '));

// Count a second use of a landing even when the first use is a milestone.
export const revisits = {
  6: [['wing_key','far_deck','fork_hub'],['cliff_key','ridge_deck','horn_hub']],
  10: [['reed_key_0','summit_top','north_seal']]
};

// [first arrival, later landing, one or more equivalent controls].
// The landing must still require a stroke after arrival, even if a player
// spends as long as they like setting up the machinery beforehand.
export const returnStrokes = {
  1: [['plate1','plate2','balance_pier']],
  2: [['high_w1','slide_high','dual_slider']],
  3: [['bell_seal','prism_btn','prism_slide']],
  6: [['belfry_deck','sky_c','belfry'],['belfry_deck','counterspan_deck','sky_turn']],
  7: [
    ['west_shrine','north_terrace','west_wing2'],
    ['a3_west_shrine','a3_east_shrine','a3_east_wing'],
    ['a3_east_shrine','a3_wlift_top','totem3_ferry']
  ],
  8: [
    ['core_seal','buoy_gate','float_barge'],
    ['core_seal','buoy_gate','sluice'],
    ['buoy_gate','core_lift_top','float_barge']
  ],
  9: [
    ['a3_as_c','a3_p_wall','a3_astro'],
    ['a3_p_wall','a3_crown_opt','a3_astro'],
    ['a3_wall_seal','a3_spire_roof','a3_cube'],
    ['a3_spire_roof','a3_spire_n','a3_cube']
  ],
  10: [
    ['far_top','landing','reed_bar'],
    ['choir_seal','gallery','west_reed'],
    ['sky_roof','gallery_end','sun_wheel'],
    ['north_seal','summit_top','sun_wheel'],
    ['east_pier','reed_key_0','east_reed'],
    ['north_seal','reed_key_0','crown_bar']
  ]
};
