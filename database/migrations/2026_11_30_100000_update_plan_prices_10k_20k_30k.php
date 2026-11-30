<?php

use App\Models\Plan;
use Illuminate\Database\Migrations\Migration;

/**
 * Nouvelle grille de prix : Simple 10 000, Pro 20 000, Pro Max 30 000 FCFA / mois
 * (annuel = 10 mois). PlanSeeder utilise firstOrCreate et ne modifie pas les offres
 * déjà en base : cette migration applique les nouveaux prix aux bases existantes,
 * comme 2026_09_28_110000. Les limites (boutiques, utilisateurs…) ne changent pas.
 */
return new class extends Migration
{
    private const PRICES = [
        Plan::CODE_SIMPLE => ['monthly_price' => 10000, 'annual_price' => 100000],
        Plan::CODE_PRO => ['monthly_price' => 20000, 'annual_price' => 200000],
        Plan::CODE_PRO_MAX => ['monthly_price' => 30000, 'annual_price' => 300000],
    ];

    public function up(): void
    {
        foreach (self::PRICES as $code => $prices) {
            Plan::where('code', $code)->update($prices);
        }
    }

    public function down(): void
    {
        // Volontairement vide : un prix est une donnée métier, un rollback ne doit pas le changer en silence.
    }
};
