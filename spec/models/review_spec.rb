require 'rails_helper'

RSpec.describe Review, type: :model do
  it "only takes whole-number scores" do
    review = Review.new(score: "4.9")
    review.validate
    expect(review.errors[:score]).to include("must be an integer")
  end
end
