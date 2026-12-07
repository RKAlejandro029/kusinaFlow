# Service workspace

The service role uses one page for the floor, tasks, table details, and order lookup. The existing KusinaFlow warm palette, brand, fonts, and account controls are retained.

Desktop places the table map next to the action queue. On phones, the action queue appears before tables. Actions are grouped by ready food, assistance, checkout, approvals, cash collection, kitchen issues, and partially ready dishes. Served orders have a separate completion section. Sections with no work are omitted; an empty queue displays a clear caught-up message.

The shift date follows Philippine time. Completed, cancelled, and rejected orders do not appear in the active queue. Unfinished orders from earlier days remain available and carry their original date. In-progress orders remain accessible from their table and through order lookup. Historical orders are available through the expandable Find an order section.

Table colors support written status labels: red for help, purple for ready food, green for checkout, orange for occupied, and blue for empty. A table can display multiple requests. These are schematic tables, not physical floor positions.

Verification: local browser checked at desktop and 390px phone width; order lookup and table interactions inspected without changing restaurant records. Workflow tests passed. ESLint completed with four pre-existing warnings. Further staff usability testing during a realistic shift is recommended before treating the design as validated by users.
