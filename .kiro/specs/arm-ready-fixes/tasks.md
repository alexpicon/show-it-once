# Tasks

- [x] 1. P0 Path-based arm step timeouts. Test: `skeleton/src/arm-timeout.test.ts` (120-degree slow job finishes, stuck fake arm still times out) and `apps/arm-helper/src/adapter-timeout.test.ts`.
- [x] 2. P0 Teaching follows through the cap. Test: `test_teach_caps.py`.
- [x] 3. P0 Refuse commands while teaching. Test: `test_teach_refuse.py`.
- [x] 4. `--check` connects without calibrating. Test: `test_check_connect.py`.
- [x] 5. Service holds slow mode. Test: `test_slow_service.py`.
- [x] 6. Arm problems block jobs. Test: `test_ready.py` and `web/src/arm-ready-fixes.test.ts`.
- [x] 7. Joint check: warn near limits. Test: `test_joint_check.py`.
- [x] 8. `--check` shows Details. Test: `test_check_details.py`.
- [x] 9. STOP failure is spoken. Test: `test_stop_fail.py` and `web/src/arm-ready-fixes.test.ts`.
- [x] 10. Camera: Mac hint, off the loop, keep the job. Test: `test_camera_fixes.py`.
- [ ] 11. One-switch "didn't finish" card. Test: `web/src/arm-card-switch.test.ts`.
- [ ] 12. Try again feedback. Test: `web/src/arm-ready-fixes.test.ts`.
- [ ] 13. Plain words in the log. Test: `web/src/arm-ready-fixes.test.ts`.
- [ ] 14. Refuse to save a job where nothing moved. Test: `test_nothing_moved.py`.
- [ ] 15. 48 px Slow checkbox, one live region. Test: `web/src/arm-ready-fixes.test.ts`.
