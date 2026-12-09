
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement('
            ALTER TABLE club_memberships
            DROP CONSTRAINT IF EXISTS club_memberships_club_id_athlete_id_unique
        ');

        DB::statement('
            CREATE UNIQUE INDEX club_memberships_one_active_unique
            ON club_memberships (club_id, athlete_id)
            WHERE is_active = TRUE
        ');
    }

    public function down(): void
    {
        DB::statement('
            DROP INDEX IF EXISTS club_memberships_one_active_unique
        ');

        DB::statement('
            ALTER TABLE club_memberships
            ADD CONSTRAINT club_memberships_club_id_athlete_id_unique
            UNIQUE (club_id, athlete_id)
        ');
    }
};
