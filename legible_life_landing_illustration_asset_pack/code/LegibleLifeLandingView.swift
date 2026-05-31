
import SwiftUI

/// Legible Life landing page that uses the raster illustration from the asset catalog.
/// Add `LegibleLifeLandingIllustrationAssets.xcassets` to your Xcode project,
/// then reference the image by name instead of trying to recreate the illustration in code.
struct LegibleLifeLandingView: View {
    var onGetStarted: () -> Void = {}
    var onSignIn: () -> Void = {}

    var body: some View {
        ZStack {
            Color("LLCreamAlt")
                .ignoresSafeArea()

            VStack(spacing: 0) {
                Spacer(minLength: 20)

                Image("LegibleLifeLogoStacked")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 142)
                    .padding(.top, 14)

                VStack(spacing: 14) {
                    Text("Your living\nledger of taste.")
                        .font(.system(size: 42, weight: .regular, design: .serif))
                        .foregroundStyle(Color("LLCharcoal"))
                        .multilineTextAlignment(.center)
                        .lineSpacing(-5)

                    Text("Rate what you watch, read, eat, drink, and experience. Remember more. Choose better.")
                        .font(.system(size: 18, weight: .regular))
                        .foregroundStyle(Color("LLBody"))
                        .multilineTextAlignment(.center)
                        .lineSpacing(3)
                        .padding(.horizontal, 28)
                }
                .padding(.top, 32)

                // Main reusable illustration asset.
                // Use Mobile for normal landing, Wide for landscape/web, Tall if you want the blank cream top included.
                Image("LLLandingCafeSceneMobile")
                    .resizable()
                    .scaledToFit()
                    .frame(maxWidth: .infinity)
                    .padding(.horizontal, 0)
                    .padding(.top, 22)

                VStack(spacing: 14) {
                    Button(action: onGetStarted) {
                        Text("Get started")
                            .font(.system(size: 21, weight: .semibold))
                            .foregroundStyle(.white)
                            .frame(maxWidth: .infinity)
                            .frame(height: 58)
                            .background(Color("LLTerracotta"))
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }

                    Button(action: onSignIn) {
                        Text("Sign in")
                            .font(.system(size: 21, weight: .semibold))
                            .foregroundStyle(Color("LLTerracotta"))
                            .frame(maxWidth: .infinity)
                            .frame(height: 58)
                            .background(Color.clear)
                            .overlay(
                                RoundedRectangle(cornerRadius: 12, style: .continuous)
                                    .stroke(Color("LLTerracotta"), lineWidth: 1.4)
                            )
                    }
                }
                .padding(.horizontal, 30)
                .padding(.top, 22)

                HStack(spacing: 18) {
                    Circle().fill(Color("LLTerracotta")).frame(width: 9, height: 9)
                    Circle().fill(Color("LLLine")).frame(width: 9, height: 9)
                    Circle().fill(Color("LLLine")).frame(width: 9, height: 9)
                    Circle().fill(Color("LLLine")).frame(width: 9, height: 9)
                }
                .padding(.top, 30)
                .padding(.bottom, 24)
            }
        }
    }
}

#Preview {
    LegibleLifeLandingView()
}
