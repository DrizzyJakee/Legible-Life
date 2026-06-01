import SwiftUI

struct BrandmarkExamplesView: View {
    var body: some View {
        VStack(spacing: 24) {
            Image("LegibleLifeLogoHorizontal")
                .resizable()
                .scaledToFit()
                .frame(width: 220)

            HStack(spacing: 16) {
                Image("LegibleLifeBrandmark")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 44, height: 44)

                Image("LegibleLifeWordmark")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 170)
            }

            Image("LegibleLifeAppIconLight")
                .resizable()
                .frame(width: 76, height: 76)
                .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        }
        .padding()
        .background(Color("LLCream"))
    }
}
