import React, { useState } from 'react';
import { CalendarDays, Copy, LogOut, Share2, UserPlus, Users } from 'lucide-react';
import { useKitchenData } from '../context/KitchenDataContext';
import type { Recipe } from '../types';

interface FamilyCirclesViewProps {
  onOpenCirclePlan: (circleId: string) => void;
  onSelectRecipe: (recipe: Recipe) => void;
}

export const FamilyCirclesView: React.FC<FamilyCirclesViewProps> = ({
  onOpenCirclePlan,
  onSelectRecipe,
}) => {
  const {
    user,
    signIn,
    circles,
    sharedRecipes,
    allRecipes,
    profile,
    createMealCircle,
    joinMealCircleByCode,
    leaveMealCircle,
    showToast,
  } = useKitchenData();

  const [newCircleName, setNewCircleName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinFeedback, setJoinFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCircleName.trim() || busy) return;
    setBusy(true);
    try {
      const created = await createMealCircle(newCircleName);
      if (created) setNewCircleName('');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim() || busy) return;
    setBusy(true);
    try {
      const res = await joinMealCircleByCode(joinCode);
      setJoinFeedback(res);
      if (res.ok) setJoinCode('');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInvite = async (name: string, code: string) => {
    const text = `Join my "${name}" family meal plan on Hearth & Pantry! Sign in and enter Invite Code: ${code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Join ${name}`, text, url: window.location.origin });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(code);
      showToast(`Invite code ${code} copied to clipboard.`);
    } catch {
      showToast(`Share invite code: ${code}`);
    }
  };

  const favoriteRecipes = allRecipes.filter((r) => profile.favoriteRecipeIds.includes(r.id));

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="border-b border-[#CBD5E1] pb-6 space-y-2">
        <p className="text-sm font-medium text-[#047857]">
          Collaborative meal plans &amp; recipe exchange
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A]">
          Family &amp; Friends Circles
        </h1>
        <p className="text-base text-[#334155] max-w-2xl">
          Plan weekly dinners together in real time, exchange family recipes, and keep everyone&apos;s grocery lists synced across phones and tablets.
        </p>
      </div>

      {!user ? (
        <section className="bg-white border border-[#CBD5E1] rounded-2xl p-8 sm:p-10 space-y-5 max-w-2xl">
          <h2 className="font-serif text-2xl font-semibold text-[#0F172A]">
            Sign in to collaborate with family &amp; sync across devices
          </h2>
          <p className="text-base text-[#334155] leading-relaxed">
            Your recipes, pantry staples, and grocery lists already work offline on this device. Sign in with Google to create shared Family Circles, invite relatives by code, and sync automatically across all your devices.
          </p>
          <button
            type="button"
            onClick={() => void signIn()}
            className="min-h-[48px] px-6 py-3 rounded-lg bg-[#047857] text-white text-base font-medium hover:bg-[#065F46] transition-colors"
          >
            Sign In with Google
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Create & Join Forms */}
          <div className="lg:col-span-5 space-y-6">
            <form
              onSubmit={handleCreate}
              className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <Users className="w-5 h-5 text-[#047857]" aria-hidden="true" />
                <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
                  Start a Family Meal Circle
                </h2>
              </div>
              <p className="text-sm text-[#334155]">
                Create a shared weekly table and invite up to 12 family members or friends.
              </p>
              <div>
                <label htmlFor="circle-name" className="block text-xs font-medium text-[#334155] mb-1">
                  Circle Name
                </label>
                <input
                  id="circle-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={newCircleName}
                  onChange={(e) => setNewCircleName(e.target.value)}
                  placeholder="e.g., Sunday Farmhouse Dinners"
                  className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] disabled:opacity-50"
              >
                Create Circle &amp; Generate Invite Code
              </button>
            </form>

            <form
              onSubmit={handleJoin}
              className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <UserPlus className="w-5 h-5 text-[#047857]" aria-hidden="true" />
                <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
                  Join with Invite Code
                </h2>
              </div>
              <div>
                <label htmlFor="join-code" className="block text-xs font-medium text-[#334155] mb-1">
                  6-Character Code
                </label>
                <input
                  id="join-code"
                  type="text"
                  required
                  minLength={6}
                  maxLength={12}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="e.g., H8K2MP"
                  className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3.5 text-base font-mono tracking-widest uppercase"
                />
              </div>
              {joinFeedback && (
                <p
                  className={`text-sm font-medium ${
                    joinFeedback.ok ? 'text-[#047857]' : 'text-[#BE123C]'
                  }`}
                >
                  {joinFeedback.message}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] rounded-lg border border-[#047857] text-[#047857] text-sm font-medium hover:bg-[#047857] hover:text-white transition-colors disabled:opacity-50"
              >
                Join Family Circle
              </button>
            </form>
          </div>

          {/* Active Circles Roster */}
          <div className="lg:col-span-7 space-y-6">
            <h2 className="font-serif text-2xl font-semibold text-[#0F172A]">
              Your Shared Meal Circles ({circles.length})
            </h2>

            {circles.length === 0 ? (
              <div className="bg-white border border-[#CBD5E1] rounded-2xl p-8 text-center space-y-2">
                <p className="text-base font-medium text-[#0F172A]">
                  You haven&apos;t joined a Family Circle yet.
                </p>
                <p className="text-sm text-[#334155]">
                  Start one on the left to get an instant invite code, or enter a code shared by a family member.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {circles.map((circle) => {
                  const isOwner = circle.ownerId === user.uid;
                  return (
                    <article
                      key={circle.id}
                      className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="text-xs text-[#334155]">
                            Hosted by {circle.ownerName} ·{' '}
                            <span className="font-mono tabular-nums">
                              {circle.memberIds.length} {circle.memberIds.length === 1 ? 'member' : 'members'}
                            </span>
                          </p>
                          <h3 className="font-serif text-xl font-semibold text-[#0F172A] mt-1">
                            {circle.name}
                          </h3>
                        </div>

                        <div className="text-right">
                          <p className="text-xs text-[#334155]">Invite Code</p>
                          <p className="font-mono text-lg font-semibold text-[#047857] tracking-widest">
                            {circle.inviteCode}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#CBD5E1]">
                        <button
                          type="button"
                          onClick={() => onOpenCirclePlan(circle.id)}
                          className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] whitespace-nowrap"
                        >
                          <CalendarDays className="w-4 h-4" aria-hidden="true" />
                          <span>Open Shared Meal Plan</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopyInvite(circle.name, circle.inviteCode)}
                          className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg border border-[#CBD5E1] text-[#0F172A] text-sm font-medium hover:border-[#047857] whitespace-nowrap"
                        >
                          <Copy className="w-4 h-4" aria-hidden="true" />
                          <span>Share Invite</span>
                        </button>

                        {!isOwner && (
                          <button
                            type="button"
                            onClick={() => void leaveMealCircle(circle.id)}
                            className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg text-sm font-medium text-[#BE123C] hover:bg-[#FFF1F2] ml-auto"
                          >
                            <LogOut className="w-4 h-4" aria-hidden="true" />
                            <span>Leave</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quick Social Share Shelf: Exchange Recipes */}
      <section className="border-t border-[#CBD5E1] pt-8 space-y-5">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#0F172A]">
            Exchange Recipes with Friends &amp; Family
          </h2>
          <p className="text-sm text-[#334155]">
            Send any favorite or family-published recipe directly via link.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(sharedRecipes.length > 0 ? sharedRecipes : favoriteRecipes.slice(0, 6)).map((rec) => (
            <div
              key={rec.id}
              className="bg-white border border-[#CBD5E1] rounded-xl p-4 flex items-center justify-between gap-4"
            >
              <button
                type="button"
                onClick={() => onSelectRecipe(rec)}
                className="text-left min-w-0 flex-1"
              >
                <p className="text-sm font-semibold text-[#0F172A] truncate hover:text-[#047857]">
                  {rec.title}
                </p>
                <p className="text-xs text-[#334155]">
                  {rec.authorName ? `By ${rec.authorName}` : rec.cuisine} · {rec.nutrition.calories} kcal
                </p>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const url = `${window.location.origin}${window.location.pathname}?recipe=${encodeURIComponent(rec.id)}`;
                  try {
                    await navigator.clipboard.writeText(url);
                    showToast(`Copied share link for "${rec.title}".`);
                  } catch {
                    showToast(`Share link ready for "${rec.title}".`);
                  }
                }}
                aria-label={`Share ${rec.title}`}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[#CBD5E1] text-[#047857] hover:bg-[#047857] hover:text-white transition-colors shrink-0"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
