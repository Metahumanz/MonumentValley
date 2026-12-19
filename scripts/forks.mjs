import { reroute } from './routes.mjs';

// Regression attempts: [chapter, retired route, removed tile, required crossing].
export function forkRoutes(routes) {
  return [
    [5, reroute(routes[4], ['gb_c #gear_b @3 a2_top', 'a2_mid #gear_a @3 gear_balcony_0 a2_top']), 'gear_balcony_0', 'a2_opt'],
    [6, reroute(routes[5],
      ['west5 #rook_pillar -rook_pillar', 'pil_low_s #rook_pillar perch_landing -rook_pillar perch_stairs_0']), 'perch_stairs_0', 'west2'],
    [8, reroute(routes[7],
      ['-float_barge #tide_arch #tide_arch #tide_arch #float_barge #tower_latch -float_barge core_seal', '-float_barge fb_tile #float_barge core_seal fb_tile -float_barge dry_quay_3'],
      ['#sluice #float_barge #core_arm', '#sluice #float_barge #float_barge #core_arm']), 'dry_pier', 'dry_1'],
    [10, reroute(routes[9], ['#wind_skiff wind_seat #wind_arm', '#wind_skiff prism_slide']), 'prism_slide', 'wind_seat']
  ];
}
