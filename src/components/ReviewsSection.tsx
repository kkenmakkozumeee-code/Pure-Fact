import { MessageSquarePlus, Star } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { CustomerReview } from '../types.ts';

interface ReviewsSectionProps {
  reviews: CustomerReview[];
  onReviewAdded: (review: CustomerReview) => void;
}

export function ReviewsSection({ reviews, onReviewAdded }: ReviewsSectionProps) {
  const [customerName, setCustomerName] = useState('');
  const [orderId, setOrderId] = useState('');
  const [serviceCategory, setServiceCategory] = useState('shoes');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName,
          order_id: orderId,
          service_category: serviceCategory,
          rating,
          comment,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(data.error || 'Could not submit your feedback.');
        return;
      }

      onReviewAdded(data.review);
      setCustomerName('');
      setOrderId('');
      setComment('');
      setRating(5);
      setSuccessMsg('Thank you! Your review has been published.');
    } catch {
      setErrorMsg('Network error submitting review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="reviews" className="py-20 bg-[#FAF8F3]">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#2E6BC6] mb-2">
              Customer Feedback &amp; Reviews
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#10233D]"
              style={{ textWrap: 'balance' }}
            >
              Real feedback from the UI &amp; Depok community
            </h2>
          </div>
          <p className="text-sm text-[#435670] max-w-md">
            Every review below is recorded directly in our database from real customers—no fabricated
            testimonials.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Reviews Feed */}
          <div className="lg:col-span-7">
            {reviews.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#10233D]/15 bg-white p-10 text-center">
                <MessageSquarePlus className="h-8 w-8 text-[#2E6BC6] mx-auto mb-3" />
                <h3 className="font-display text-lg font-bold text-[#10233D]">
                  No customer reviews yet
                </h3>
                <p className="text-sm text-[#435670] mt-1 max-w-md mx-auto">
                  Completed a cleaning with PURE-FACT? Share your experience using the feedback form
                  alongside your optional Order ID.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="rounded-3xl border border-[#10233D]/10 bg-white p-6 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-0.5 text-[#2E6BC6]" aria-label={`${rev.rating} out of 5 stars`}>
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              className={`h-4 w-4 ${idx < rev.rating ? 'fill-[#2E6BC6]' : 'text-[#10233D]/20'}`}
                            />
                          ))}
                        </div>
                        <span className="text-xs text-[#435670] capitalize">{rev.service_category}</span>
                      </div>
                      <p className="text-sm text-[#10233D] leading-relaxed">“{rev.comment}”</p>
                    </div>

                    <div className="border-t border-[#10233D]/8 pt-3 flex items-center justify-between text-xs text-[#435670]">
                      <span className="font-semibold text-[#10233D]">{rev.customer_name}</span>
                      <span>
                        {rev.verified_order && rev.order_id
                          ? `Verified · ${rev.order_id}`
                          : new Date(rev.created_at).toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Leave Feedback Form */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleSubmit}
              className="rounded-3xl border border-[#10233D]/10 bg-white p-6 sm:p-7 space-y-4"
            >
              <h3 className="font-display text-lg font-bold text-[#10233D]">Share Your Experience</h3>

              <div>
                <label htmlFor="review-name" className="block text-xs font-semibold text-[#10233D] mb-1">
                  Your Name *
                </label>
                <input
                  id="review-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Raka Pratama (FEB UI)"
                  className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-2.5 text-sm text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="review-category" className="block text-xs font-semibold text-[#10233D] mb-1">
                    Item Cleaned
                  </label>
                  <select
                    id="review-category"
                    value={serviceCategory}
                    onChange={(e) => setServiceCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2.5 text-sm text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                  >
                    <option value="shoes">Shoes</option>
                    <option value="bag">Bag</option>
                    <option value="hat">Hat</option>
                    <option value="helmet">Helmet</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="review-order-id" className="block text-xs font-semibold text-[#10233D] mb-1">
                    Order ID (Optional)
                  </label>
                  <input
                    id="review-order-id"
                    type="text"
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                    placeholder="PF-..."
                    className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-3 py-2.5 text-sm font-mono text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#10233D] mb-1.5">Rating</span>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`h-5 w-5 transition-colors ${
                          star <= rating ? 'fill-[#2E6BC6] text-[#2E6BC6]' : 'text-[#10233D]/20'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs text-[#435670] ml-1 tabular-nums">{rating} / 5</span>
                </div>
              </div>

              <div>
                <label htmlFor="review-comment" className="block text-xs font-semibold text-[#10233D] mb-1">
                  Your Review *
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="How did your sneakers, bag, hat, or helmet turn out?"
                  className="w-full rounded-xl border border-[#10233D]/15 bg-[#FAF8F3] px-4 py-2.5 text-sm text-[#10233D] focus:border-[#2E6BC6] focus:bg-white focus:outline-none"
                />
              </div>

              {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}
              {successMsg && <p className="text-xs text-[#1F8A5B] font-medium">{successMsg}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[#10233D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2E6BC6] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
